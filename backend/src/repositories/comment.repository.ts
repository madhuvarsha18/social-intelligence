import type { Types } from "mongoose";
import { CommentModel, type NewComment } from "../models/Comment";
import type { Sentiment } from "../models/Sentiment";

/** Fields that never change after the first save; the refreshed ones go in $set. */
function insertOnly({ text, likes, postedAt, ...rest }: NewComment) {
  return rest;
}

export async function upsertComments(comments: NewComment[]) {
  if (comments.length === 0) {
    return;
  }
  await CommentModel.bulkWrite(
    comments.map((comment) => ({
      updateOne: {
        filter: { postId: comment.postId, externalId: comment.externalId },
        update: { $set: { text: comment.text, likes: comment.likes, postedAt: comment.postedAt }, $setOnInsert: insertOnly(comment) },
        upsert: true,
      },
    })),
  );
}

export function findUnclassifiedComments(brandId: Types.ObjectId, limit: number) {
  return CommentModel.find({ brandId, sentiment: { $exists: false } })
    .sort({ likes: -1 })
    .limit(limit)
    .select("text")
    .lean();
}

export async function setCommentSentiments(updates: { id: Types.ObjectId; sentiment: Sentiment }[]) {
  if (updates.length === 0) {
    return;
  }
  await CommentModel.bulkWrite(
    updates.map(({ id, sentiment }) => ({ updateOne: { filter: { _id: id }, update: { $set: { sentiment } } } })),
  );
}

export async function deleteCommentsByBrand(brandId: Types.ObjectId) {
  await CommentModel.deleteMany({ brandId });
}
