import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { upsertComments } from "../repositories/comment.repository";
import { findPostsNeedingComments, markCommentsFetched } from "../repositories/post.repository";
import { fetchComments } from "./comment.collectors";
import { activePlatforms } from "./mention.service";
import { monidClient } from "./monid.instance";
import { redactText } from "./processing.service";

type PostToFetch = Awaited<ReturnType<typeof findPostsNeedingComments>>[number];

async function collectForPost(brandId: Types.ObjectId, post: PostToFetch) {
  const collected = await fetchComments(monidClient, post.platform, post.url);
  const comments = collected
    .map((comment) => ({ ...comment, text: redactText(comment.text) }))
    .filter((comment) => comment.text.length > 0)
    .map((comment) => ({ ...comment, brandId, postId: post._id, postUrl: post.url, platform: post.platform }));
  await upsertComments(comments);
  await markCommentsFetched(post._id);
  return comments.length;
}

/**
 * Fetches comments for the busiest posts not fetched before. Free sources are limited to
 * about 50 calls an hour, so only a few posts per platform are read each run.
 */
export async function collectComments(brandId: Types.ObjectId, postsPerPlatform: number): Promise<void> {
  const groups = await Promise.all(activePlatforms().map((platform) => findPostsNeedingComments(brandId, platform, postsPerPlatform)));
  const results = await Promise.allSettled(groups.flat().map((post) => collectForPost(brandId, post)));
  const failed = results.filter((result) => result.status === "rejected");
  failed.forEach((result) => logger.warn({ err: (result as PromiseRejectedResult).reason }, "comment collection failed"));
  const saved = results.reduce((sum, result) => sum + (result.status === "fulfilled" ? result.value : 0), 0);
  logger.info({ brandId, posts: results.length, failed: failed.length, saved }, "comments collected");
}
