import { Types } from "mongoose";
import { accepted } from "../models/Relevance";
import type { Sentiment } from "../models/Sentiment";
import { SocialPostModel, type NewSocialPost, type Platform } from "../models/SocialPost";
import { CLASSIFIER_VERSION } from "../services/relevance.service";

export const publicPost = "platform url title text community likes comments views reportedMetrics postedAt sentiment relevance.matchedHospitalUnitId";

export interface PostScope {
  _id?: { $in: Types.ObjectId[] };
  postedAt?: { $gte: Date; $lte: Date };
  platform?: { $in: Platform[] };
}

export function storedPosts(brandId: Types.ObjectId, platform: Platform, keys: string[], externalIds: string[]) {
  return SocialPostModel.find({ brandId, platform, $or: [
    { contentKey: { $in: keys } }, { externalId: { $in: externalIds } },
  ] }).select("_id externalId contentKey relevance").lean();
}

type StoredPost = Awaited<ReturnType<typeof storedPosts>>[number];

export async function upsertPosts(items: { post: NewSocialPost & { contentKey: string }; previous?: StoredPost }[]) {
  if (!items.length) return { added: 0, updated: 0 };
  const operations = items.map(({ post, previous }) => {
    const { externalId, ...data } = post;
    const reset = previous?.relevance?.fingerprint !== post.relevance?.fingerprint;
    return { updateOne: {
      filter: previous ? { _id: previous._id } : { brandId: post.brandId, platform: post.platform, contentKey: post.contentKey },
      update: {
        $set: data, $setOnInsert: { externalId },
        ...(!post.officialAccount || reset ? { $unset: {
          ...(!post.officialAccount ? { officialAccount: "" } : {}),
          ...(reset ? { sentiment: "", complaintCategory: "", commentsFetchedAt: "" } : {}),
        } } : {}),
      },
      upsert: !previous,
    } };
  });
  const result = await SocialPostModel.bulkWrite(operations);
  return { added: result.upsertedCount, updated: result.matchedCount };
}

export function findPostsByBrand(brandId: string, limit: number) {
  return SocialPostModel.find({ brandId, ...accepted }).sort({ postedAt: -1, _id: -1 }).limit(limit).select(publicPost).lean();
}

export function findPostsForReview(brandId: string, platform: "instagram" | "twitter", status: "pending" | "rejected", before?: string) {
  const current = { "relevance.classifierVersion": CLASSIFIER_VERSION };
  const filter = status === "rejected"
    ? { ...current, "relevance.relevanceStatus": "irrelevant" as const }
    : { $or: [{ ...current, "relevance.relevanceStatus": "uncertain" as const }, { "relevance.classifierVersion": { $ne: CLASSIFIER_VERSION } }] };
  return SocialPostModel.find({ brandId, platform, ...filter, ...(before ? { _id: { $lt: new Types.ObjectId(before) } } : {}) })
    .sort({ _id: -1 }).limit(26).select("platform title text url postedAt relevance.reason relevance.classifierVersion").lean();
}

export function countStoredReviews(brandId: Types.ObjectId) {
  return SocialPostModel.aggregate<{ platform: "instagram" | "twitter"; pending: number; rejected: number }>([
    { $match: { brandId, platform: { $in: ["instagram", "twitter"] } } },
    { $group: {
      _id: "$platform",
      pending: { $sum: { $cond: [{ $or: [
        { $ne: [{ $ifNull: ["$relevance.classifierVersion", ""] }, CLASSIFIER_VERSION] },
        { $eq: ["$relevance.relevanceStatus", "uncertain"] },
      ] }, 1, 0] } },
      rejected: { $sum: { $cond: [{ $and: [
        { $eq: ["$relevance.classifierVersion", CLASSIFIER_VERSION] },
        { $eq: ["$relevance.relevanceStatus", "irrelevant"] },
      ] }, 1, 0] } },
    } },
    { $project: { _id: 0, platform: "$_id", pending: 1, rejected: 1 } },
  ]);
}

export interface PlatformMetrics {
  platform: Platform;
  posts: number;
  likes?: number;
  comments?: number;
  views?: number;
}

export function summarizeVerifiedPosts(posts: Awaited<ReturnType<typeof findAllPostsByBrand>>): PlatformMetrics[] {
  const summaries = new Map<Platform, PlatformMetrics>();
  for (const post of posts) {
    const row = summaries.get(post.platform) ?? { platform: post.platform, posts: 0 };
    row.posts += 1;
    for (const metric of ["likes", "comments", "views"] as const) {
      if (post.reportedMetrics?.includes(metric)) row[metric] = (row[metric] ?? 0) + post[metric];
    }
    summaries.set(post.platform, row);
  }
  return [...summaries.values()].sort((a, b) => a.platform.localeCompare(b.platform));
}

export function summarisePostsByPlatform(brandId: Types.ObjectId, scope: PostScope = {}) {
  const metrics = ["likes", "comments", "views"] as const;
  const measured = (key: string) => ({ $in: [key, { $ifNull: ["$reportedMetrics", []] }] });
  return SocialPostModel.aggregate<PlatformMetrics>([
    { $match: { brandId, ...accepted, ...scope } },
    { $group: {
      _id: "$platform", posts: { $sum: 1 },
      ...Object.fromEntries(metrics.flatMap((key) => [
        [key, { $sum: { $cond: [measured(key), `$${key}`, 0] } }],
        [`${key}Available`, { $sum: { $cond: [measured(key), 1, 0] } }],
      ])),
    } },
    { $project: {
      _id: 0, platform: "$_id", posts: 1,
      ...Object.fromEntries(metrics.map((key) => [key, { $cond: [{ $gt: [`$${key}Available`, 0] }, `$${key}`, "$$REMOVE"] }])),
    } },
    { $sort: { platform: 1 } },
  ]);
}

export function findAllPostsByBrand(brandId: Types.ObjectId) {
  return SocialPostModel.find({ brandId, ...accepted }).sort({ postedAt: -1, _id: -1 }).select(publicPost).lean();
}

export function findPostsNeedingComments(brandId: Types.ObjectId, platform: Platform, limit: number, sampleIds?: Types.ObjectId[]) {
  return SocialPostModel.find({ brandId, platform, ...accepted, commentsFetchedAt: { $exists: false },
    ...(sampleIds ? { _id: { $in: sampleIds } } : {}),
  })
    .sort({ comments: -1, likes: -1, views: -1 })
    .limit(limit)
    .select("platform url title text relevance")
    .lean();
}

export async function markCommentsFetched(postId: Types.ObjectId, fingerprint: string) {
  await SocialPostModel.updateOne({ _id: postId, ...accepted, "relevance.fingerprint": fingerprint }, { $set: { commentsFetchedAt: new Date() } });
}

export function findUnclassifiedPosts(brandId: Types.ObjectId, limit: number) {
  return SocialPostModel.find({ brandId, ...accepted, sentiment: { $exists: false } })
    .sort({ likes: -1 })
    .limit(limit)
    .select("title text relevance.fingerprint")
    .lean();
}

export async function setPostSentiments(updates: { id: Types.ObjectId; sentiment: Sentiment; fingerprint?: string }[]) {
  if (!updates.length) return;
  await SocialPostModel.bulkWrite(updates.map(({ id, sentiment, fingerprint }) => ({
    updateOne: { filter: { _id: id, ...accepted, "relevance.fingerprint": fingerprint }, update: { $set: { sentiment } } },
  })));
}
