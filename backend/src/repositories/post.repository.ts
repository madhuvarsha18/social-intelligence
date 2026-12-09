import type { Types } from "mongoose";
import { SocialPostModel, type NewSocialPost } from "../models/SocialPost";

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
