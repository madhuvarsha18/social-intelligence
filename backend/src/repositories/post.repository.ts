import type { Types } from "mongoose";
import type { Sentiment } from "../models/Sentiment";
import { SocialPostModel, type NewSocialPost, type Platform } from "../models/SocialPost";

/** Inserts unseen posts and refreshes engagement on known ones. */
export async function upsertPosts(posts: NewSocialPost[]): Promise<{ added: number; updated: number }> {
  if (posts.length === 0) {
    return { added: 0, updated: 0 };
  }
  const result = await SocialPostModel.bulkWrite(
    posts.map((post) => ({
      updateOne: {
        filter: { brandId: post.brandId, platform: post.platform, externalId: post.externalId },
        update: { $set: post },
        upsert: true,
      },
    })),
  );
  return { added: result.upsertedCount, updated: result.matchedCount };
}

export function findPostsByBrand(brandId: string, limit: number) {
  return SocialPostModel.find({ brandId }).sort({ postedAt: -1 }).limit(limit).lean();
}

export function summarisePostsByPlatform(brandId: Types.ObjectId) {
  return SocialPostModel.aggregate([
    { $match: { brandId } },
    {
      $group: {
        _id: "$platform",
        posts: { $sum: 1 },
        likes: { $sum: "$likes" },
        comments: { $sum: "$comments" },
        views: { $sum: "$views" },
      },
    },
    { $project: { _id: 0, platform: "$_id", posts: 1, likes: 1, comments: 1, views: 1 } },
    { $sort: { platform: 1 } },
  ]);
}

export function findAllPostsByBrand(brandId: Types.ObjectId) {
  return SocialPostModel.find({ brandId }).lean();
}

export function findPostsNeedingComments(brandId: Types.ObjectId, platform: Platform, limit: number) {
  return SocialPostModel.find({ brandId, platform, commentsFetchedAt: { $exists: false } })
    .sort({ comments: -1, likes: -1, views: -1 })
    .limit(limit)
    .select("platform url")
    .lean();
}

export async function markCommentsFetched(postId: Types.ObjectId) {
  await SocialPostModel.updateOne({ _id: postId }, { $set: { commentsFetchedAt: new Date() } });
}

export function findUnclassifiedPosts(brandId: Types.ObjectId, limit: number) {
  return SocialPostModel.find({ brandId, sentiment: { $exists: false } })
    .sort({ likes: -1 })
    .limit(limit)
    .select("title text")
    .lean();
}

export async function setPostSentiments(updates: { id: Types.ObjectId; sentiment: Sentiment }[]) {
  if (updates.length === 0) {
    return;
  }
  await SocialPostModel.bulkWrite(
    updates.map(({ id, sentiment }) => ({ updateOne: { filter: { _id: id }, update: { $set: { sentiment } } } })),
  );
}

export async function deletePostsByBrand(brandId: Types.ObjectId) {
  await SocialPostModel.deleteMany({ brandId });
}
