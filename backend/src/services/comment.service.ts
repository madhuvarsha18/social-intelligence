import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { storedComments, upsertComments } from "../repositories/comment.repository";
import { findPostsNeedingComments, markCommentsFetched } from "../repositories/post.repository";
import { fetchComments } from "./comment.collectors";
import { deduplicate } from "./content-key";
import type { HospitalIdentity } from "./hospital.identity";
import { llmClient } from "./llm.instance";
import { activePlatforms } from "./mention.service";
import { monidClient } from "./monid.instance";
import { redactText } from "./processing.service";
import { classifyRelevance } from "./relevance.service";

type PostToFetch = Awaited<ReturnType<typeof findPostsNeedingComments>>[number];

export function commentContext(post: PostToFetch) {
  if (post.relevance?.relevanceStatus !== "relevant") return undefined;
  return { title: post.title, text: post.text, unitId: post.relevance.matchedHospitalUnitId, fingerprint: post.relevance.fingerprint };
}

/** The repository only selects accepted parents. Recheck the classification before each provider call. */
export async function collectComments(brandId: Types.ObjectId, hospital: HospitalIdentity, postsPerPlatform: number, sampleIds?: Types.ObjectId[]) {
  const groups = await Promise.all(activePlatforms().map((platform) => findPostsNeedingComments(brandId, platform, postsPerPlatform, sampleIds)));
  let complete = true;
  const targets = groups.flat();
  for (let offset = 0; offset < targets.length; offset += 4) {
    const results = await Promise.allSettled(targets.slice(offset, offset + 4).map(async (post) => {
      const parent = commentContext(post);
      if (!parent?.fingerprint) return null;
      const collected = await fetchComments(monidClient, post.platform, post.url);
      const comments = deduplicate(collected, (comment) => comment.externalId).map((comment) => ({
        ...comment, text: redactText(comment.text),
        postedAt: Number.isFinite(+comment.postedAt) ? comment.postedAt : new Date(0),
      })).filter((comment) => comment.text && !/^\[(?:deleted|removed)\]$/i.test(comment.text));
      const previous = new Map((await storedComments(post._id, comments.map(({ externalId }) => externalId))).map((item) => [item.externalId, item.relevance]));
      return { post, parent, comments, previous };
    }));
    const saved = results.flatMap((item) => item.status === "fulfilled" && item.value ? [item.value] : []);
    if (results.some((item) => item.status === "rejected")) complete = false;
    const decisions = await classifyRelevance(saved.flatMap(({ post, parent, comments, previous }) => comments.map((comment) => ({
      input: { platform: post.platform, text: comment.text, postedAt: comment.postedAt, parent },
      previous: previous.get(comment.externalId),
    }))), hospital, llmClient, 1);
    if (decisions.some(({ method }) => method === "deferred")) complete = false;
    let index = 0;
    await Promise.all(saved.map(async ({ post, parent, comments, previous }) => {
      const postDecisions = decisions.slice(index, index + comments.length);
      index += comments.length;
      await upsertComments(comments.map((comment, commentIndex) => ({
        comment: { ...comment, platform: post.platform, postUrl: post.url, postId: post._id, brandId,
          parentFingerprint: parent.fingerprint, relevance: postDecisions[commentIndex] },
        fingerprint: previous.get(comment.externalId)?.fingerprint,
      })));
      if (shouldMarkCommentsFetched(postDecisions)) {
        await markCommentsFetched(post._id, parent.fingerprint);
      }
    }));
  }
  logger.info({ brandId, posts: targets.length, complete }, "relevant comment collection complete");
  return complete;
}

export function shouldMarkCommentsFetched(decisions: { method: string }[]) {
  return decisions.length === 0 || decisions.every(({ method }) => method !== "deferred");
}
