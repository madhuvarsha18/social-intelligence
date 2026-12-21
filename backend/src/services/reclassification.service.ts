import type { Types } from "mongoose";
import { CommentModel, type NewComment } from "../models/Comment";
import { NewsItemModel } from "../models/NewsItem";
import { SocialPostModel } from "../models/SocialPost";
import { canonicalUrl, postKey } from "./content-key";
import type { HospitalIdentity } from "./hospital.identity";
import { redactText } from "./processing.service";
import { CLASSIFIER_VERSION, classifyRelevance, type Relevance, type RelevanceClient, type RelevanceInput } from "./relevance.service";

interface Options {
  apply: boolean;
  limit: number;
  retryDeferred: boolean;
  client?: RelevanceClient | null;
}

export const parentExclusion = (relevance?: Relevance) => relevance?.relevanceStatus === "irrelevant" ? "irrelevant" : "uncertain";
const blank = () => ({ relevant: 0, irrelevant: 0, uncertain: 0, duplicate: 0 });
function excluded(decision: Relevance, reason: string, status: "irrelevant" | "uncertain", deferred = false): Relevance {
  return { ...decision, relevanceStatus: status, certainty: status === "irrelevant" ? "strong" : "limited",
    matchedEntityId: undefined, matchedHospitalUnitId: undefined, method: deferred ? "deferred" : "deterministic", reason };
}

export async function reclassifyBrand(brandId: Types.ObjectId, hospital: HospitalIdentity, options: Options) {
  const filter = { brandId, $or: [
    { "relevance.classifierVersion": { $ne: CLASSIFIER_VERSION } },
    ...(options.retryDeferred ? [{ "relevance.method": "deferred" as const }] : []),
  ] };
  const report = { posts: blank(), comments: blank(), news: blank(), more: { posts: false, comments: false, news: false } };

  const posts = await SocialPostModel.find(filter).sort({ _id: 1 }).limit(options.limit + 1).lean();
  const boundedPosts = posts.slice(0, options.limit);
  report.more.posts = posts.length > options.limit;
  const news = await NewsItemModel.find(filter).sort({ _id: 1 }).limit(options.limit + 1).lean();
  const boundedNews = news.slice(0, options.limit);
  report.more.news = news.length > options.limit;
  const comments = await CommentModel.aggregate<NewComment & { _id: Types.ObjectId }>([
    { $match: { brandId } },
    { $lookup: {
      from: SocialPostModel.collection.name, localField: "postId", foreignField: "_id",
      pipeline: [{ $project: { relevance: 1 } }], as: "currentParent",
    } },
    { $match: { $or: [...filter.$or, {
      "relevance.relevanceStatus": "relevant",
      $expr: { $or: [
        { $ne: [{ $ifNull: [{ $first: "$currentParent.relevance.classifierVersion" }, ""] }, CLASSIFIER_VERSION] },
        { $ne: [{ $ifNull: [{ $first: "$currentParent.relevance.relevanceStatus" }, ""] }, "relevant"] },
        { $ne: [{ $first: "$currentParent.relevance.fingerprint" }, "$parentFingerprint"] },
      ] },
    }] } },
    { $sort: { _id: 1 } }, { $limit: options.limit + 1 }, { $unset: "currentParent" },
  ]);
  const boundedComments = comments.slice(0, options.limit);
  report.more.comments = comments.length > options.limit;

  const makePosts = (items: typeof boundedPosts) => items.map((post) => ({
    input: { platform: post.platform, title: redactText(post.title), text: redactText(post.text), source: post.community,
      url: canonicalUrl(post.url), postedAt: post.postedAt, officialAccount: post.officialAccount },
    previous: post.relevance,
  }));
  const postDecisions = await classifyRelevance(makePosts(boundedPosts), hospital, options.client, 2);
  const seenPosts = new Set<string>();
  const staged = new Map<string, Relevance>();
  for (const [index, post] of boundedPosts.entries()) {
    const stableKey = postKey(post.platform, post.url, post.externalId);
    const scopedKey = `${post.platform}:${stableKey}`;
    const existing = await SocialPostModel.exists({ brandId, platform: post.platform, $or: [
      { contentKey: stableKey }, { externalId: post.externalId },
    ], _id: { $ne: post._id } });
    const duplicate = seenPosts.has(scopedKey) || Boolean(existing);
    seenPosts.add(scopedKey);
    const decision = duplicate ? excluded(postDecisions[index], "Duplicate platform post", "irrelevant")
      : !canonicalUrl(post.url) ? excluded(postDecisions[index], "Invalid source link", "uncertain") : postDecisions[index];
    staged.set(String(post._id), decision);
    report.posts[decision.relevanceStatus] += 1;
    if (duplicate) report.posts.duplicate += 1;
    if (options.apply) await SocialPostModel.updateOne({ _id: post._id, ...filter }, {
      $set: { relevance: decision, reportedMetrics: post.reportedMetrics ?? [], ...(!duplicate ? { contentKey: stableKey } : {}) },
      $unset: { sentiment: "", complaintCategory: "", ...(duplicate ? { contentKey: "" } : {}) },
    });
  }

  const parents = new Map((await SocialPostModel.find({
    brandId, _id: { $in: boundedComments.map(({ postId }) => postId) },
  }).lean()).map((parent) => [String(parent._id), parent]));
  const commentInputs = boundedComments.map((comment) => {
    const parent = parents.get(String(comment.postId));
    const decision = staged.get(String(comment.postId)) ?? parent?.relevance;
    const accepted = parent && decision?.classifierVersion === CLASSIFIER_VERSION && decision.relevanceStatus === "relevant";
    const input: RelevanceInput = {
      platform: comment.platform, text: redactText(comment.text), postedAt: comment.postedAt,
      parent: accepted ? { title: redactText(parent.title), text: redactText(parent.text), unitId: decision.matchedHospitalUnitId, fingerprint: decision.fingerprint } : undefined,
    };
    return { input, accepted, decision, previous: comment.relevance };
  });
  const approved = commentInputs.filter((entry) => entry.accepted);
  const reviewed = await classifyRelevance(approved, hospital, options.client, 1);
  const held = await classifyRelevance(commentInputs.filter((entry) => !entry.accepted), hospital);
  let approvedIndex = 0;
  let heldIndex = 0;
  for (const [index, comment] of boundedComments.entries()) {
    const { input, accepted, decision } = commentInputs[index];
    const result = accepted ? reviewed[approvedIndex++] :
      excluded(held[heldIndex++], "Parent post was not accepted", parentExclusion(decision), decision?.relevanceStatus !== "irrelevant");
    report.comments[result.relevanceStatus] += 1;
    if (options.apply) await CommentModel.updateOne({ _id: comment._id }, {
      $set: { relevance: result, ...(input.parent?.fingerprint ? { parentFingerprint: input.parent.fingerprint } : {}) },
      $unset: { sentiment: "", complaintCategory: "", ...(!input.parent ? { parentFingerprint: "" } : {}) },
    });
  }

  const articles = boundedNews.map((item) => ({
    input: { platform: "news" as const, title: redactText(item.title), text: redactText(item.snippet),
      url: canonicalUrl(item.url), source: item.publisher, postedAt: item.publishedAt },
    previous: item.relevance,
  }));
  const newsDecisions = await classifyRelevance(articles, hospital, options.client, 1);
  const seenNews = new Set<string>();
  for (const [index, item] of boundedNews.entries()) {
    const url = articles[index].input.url;
    const existing = await NewsItemModel.exists({ brandId, $or: [{ url }, { contentKey: url }], "relevance.relevanceStatus": "relevant", _id: { $ne: item._id } });
    const duplicate = seenNews.has(url) || Boolean(existing);
    seenNews.add(url);
    const result = !url ? excluded(newsDecisions[index], "Invalid source link", "uncertain") : duplicate
      ? excluded(newsDecisions[index], "Duplicate article URL", "irrelevant") : newsDecisions[index];
    report.news[result.relevanceStatus] += 1;
    if (duplicate) report.news.duplicate += 1;
    if (options.apply) await NewsItemModel.updateOne({ _id: item._id, ...filter }, {
      $set: { relevance: result, ...(url && !duplicate ? { contentKey: url } : {}) },
      $unset: { category: "", ...(duplicate ? { contentKey: "" } : {}) },
    });
  }
  return report;
}

