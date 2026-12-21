import type { PipelineStage, Types } from "mongoose";
import { CommentModel } from "../models/Comment";
import type { ComplaintCategory } from "../models/Complaint";
import { accepted } from "../models/Relevance";
import { SocialPostModel } from "../models/SocialPost";
import { eligibleComments } from "./eligible-comments";
import type { PostScope } from "./post.repository";
import { commentScope } from "./sentiment.repository";

type Update = { id: Types.ObjectId; category: ComplaintCategory; fingerprint?: string };

const setCategories = (updates: Update[]) => updates.map(({ id, category, fingerprint }) => ({
  updateOne: { filter: { _id: id, ...accepted, "relevance.fingerprint": fingerprint }, update: { $set: { complaintCategory: category } } },
}));

export async function findUncategorisedNegatives(brandId: Types.ObjectId, limit: number) {
  const filter = { brandId, sentiment: "negative", complaintCategory: { $exists: false } } as const;
  const [posts, comments] = await Promise.all([
    SocialPostModel.find({ ...filter, ...accepted }).sort({ likes: -1 }).limit(limit).select("title text relevance.fingerprint").lean(),
    CommentModel.aggregate<{ _id: Types.ObjectId; text: string; relevance: { fingerprint: string } }>([
      ...eligibleComments(filter), { $sort: { likes: -1 } }, { $limit: limit }, { $project: { text: 1, "relevance.fingerprint": 1 } },
    ]),
  ]);
  return { posts, comments };
}

export async function setPostComplaintCategories(updates: Update[]) {
  if (updates.length) await SocialPostModel.bulkWrite(setCategories(updates));
}

export async function setCommentComplaintCategories(updates: Update[]) {
  if (updates.length) await CommentModel.bulkWrite(setCategories(updates));
}

export async function countComplaintCategories(brandId: Types.ObjectId, scope: PostScope = {}): Promise<Record<string, number>> {
  const filter = { brandId, complaintCategory: { $exists: true, $ne: "unrelated" }, sentiment: "negative" } as const;
  const group: PipelineStage = { $group: { _id: "$complaintCategory", count: { $sum: 1 } } };
  const [posts, comments] = await Promise.all([
    SocialPostModel.aggregate<{ _id: string; count: number }>([{ $match: { ...filter, ...accepted, ...scope } }, group]),
    CommentModel.aggregate<{ _id: string; count: number }>([...eligibleComments({ ...filter, ...commentScope(scope) }), group]),
  ]);
  const counts: Record<string, number> = {};
  for (const { _id, count } of [...posts, ...comments]) counts[_id] = (counts[_id] ?? 0) + count;
  return counts;
}

export async function findCategorisedComplaints(brandId: Types.ObjectId, limit: number, scope: PostScope = {}) {
  const filter = { brandId, complaintCategory: { $exists: true, $ne: "unrelated" }, sentiment: "negative" } as const;
  const [posts, comments] = await Promise.all([
    SocialPostModel.find({ ...filter, ...accepted, ...scope }).sort({ likes: -1 }).limit(limit).select("platform title text url likes postedAt complaintCategory").lean(),
    CommentModel.aggregate<{ platform: string; text: string; postUrl: string; likes: number; postedAt: Date; complaintCategory: ComplaintCategory }>([
      ...eligibleComments({ ...filter, ...commentScope(scope) }), { $sort: { likes: -1 } }, { $limit: limit },
      { $project: { platform: 1, text: 1, postUrl: 1, likes: 1, postedAt: 1, complaintCategory: 1 } },
    ]),
  ]);
  return [
    ...posts.map((post) => ({
      category: post.complaintCategory!, platform: post.platform, kind: "post" as const,
      text: post.title || post.text, url: post.url, likes: post.likes, postedAt: post.postedAt,
    })),
    ...comments.map((comment) => ({
      category: comment.complaintCategory, platform: comment.platform, kind: "comment" as const,
      text: comment.text, url: comment.postUrl, likes: comment.likes, postedAt: comment.postedAt,
    })),
  ];
}
