import type { Types } from "mongoose";
import { CommentModel } from "../models/Comment";
import type { ComplaintCategory } from "../models/Complaint";
import { SocialPostModel } from "../models/SocialPost";

type Update = { id: Types.ObjectId; category: ComplaintCategory };

const setCategories = (updates: Update[]) =>
  updates.map(({ id, category }) => ({ updateOne: { filter: { _id: id }, update: { $set: { complaintCategory: category } } } }));

export async function findUncategorisedNegatives(brandId: Types.ObjectId, limit: number) {
  const filter = { brandId, sentiment: "negative" as const, complaintCategory: { $exists: false } };
  const [posts, comments] = await Promise.all([
    SocialPostModel.find(filter).sort({ likes: -1 }).limit(limit).select("title text").lean(),
    CommentModel.find(filter).sort({ likes: -1 }).limit(limit).select("text").lean(),
  ]);
  return { posts, comments };
}

export async function setPostComplaintCategories(updates: Update[]) {
  if (updates.length > 0) {
    await SocialPostModel.bulkWrite(setCategories(updates));
  }
}

export async function setCommentComplaintCategories(updates: Update[]) {
  if (updates.length > 0) {
    await CommentModel.bulkWrite(setCategories(updates));
  }
}

/** Complaints per category, used to compare brands. */
export async function countComplaintCategories(brandId: Types.ObjectId): Promise<Record<string, number>> {
  const pipeline = [
    { $match: { brandId, complaintCategory: { $exists: true } } },
    { $group: { _id: "$complaintCategory", count: { $sum: 1 } } },
  ];
  const [posts, comments] = await Promise.all([
    SocialPostModel.aggregate<{ _id: string; count: number }>(pipeline),
    CommentModel.aggregate<{ _id: string; count: number }>(pipeline),
  ]);
  const counts: Record<string, number> = {};
  for (const { _id, count } of [...posts, ...comments]) {
    counts[_id] = (counts[_id] ?? 0) + count;
  }
  return counts;
}

export async function findCategorisedComplaints(brandId: Types.ObjectId, limit: number) {
  const filter = { brandId, complaintCategory: { $exists: true } };
  const [posts, comments] = await Promise.all([
    SocialPostModel.find(filter).sort({ likes: -1 }).limit(limit).select("platform title text url likes postedAt complaintCategory").lean(),
    CommentModel.find(filter).sort({ likes: -1 }).limit(limit).select("platform text postUrl likes postedAt complaintCategory").lean(),
  ]);
  return [
    ...posts.map((post) => ({
      category: post.complaintCategory!,
      platform: post.platform,
      kind: "post" as const,
      text: post.title || post.text,
      url: post.url,
      likes: post.likes,
      postedAt: post.postedAt,
    })),
    ...comments.map((comment) => ({
      category: comment.complaintCategory!,
      platform: comment.platform,
      kind: "comment" as const,
      text: comment.text,
      url: comment.postUrl,
      likes: comment.likes,
      postedAt: comment.postedAt,
    })),
  ];
}
