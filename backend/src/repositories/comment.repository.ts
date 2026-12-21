import type { Types } from "mongoose";
import { CommentModel, type NewComment } from "../models/Comment";
import { accepted } from "../models/Relevance";
import type { Sentiment } from "../models/Sentiment";
import { eligibleComments } from "./eligible-comments";

export function storedComments(postId: Types.ObjectId, externalIds: string[]) {
  return CommentModel.find({ postId, externalId: { $in: externalIds } }).select("externalId relevance").lean();
}

export async function upsertComments(comments: { comment: NewComment; fingerprint?: string }[]) {
  if (!comments.length) return;
  await CommentModel.bulkWrite(comments.map(({ comment, fingerprint }) => {
    const { brandId, postId, externalId, ...data } = comment;
    return {
      updateOne: {
        filter: { postId, externalId },
        update: {
          $set: data, $setOnInsert: { brandId },
          ...(comment.relevance?.fingerprint !== fingerprint ? { $unset: { sentiment: "", complaintCategory: "" } } : {}),
        },
        upsert: true,
      },
    };
  }));
}

export function findUnclassifiedComments(brandId: Types.ObjectId, limit: number) {
  return CommentModel.aggregate<{ _id: Types.ObjectId; text: string; relevance: { fingerprint: string } }>([
    ...eligibleComments({ brandId, sentiment: { $exists: false } }),
    { $sort: { likes: -1 } }, { $limit: limit }, { $project: { text: 1, "relevance.fingerprint": 1 } },
  ]);
}

export async function setCommentSentiments(updates: { id: Types.ObjectId; sentiment: Sentiment; fingerprint?: string }[]) {
  if (!updates.length) return;
  await CommentModel.bulkWrite(updates.map(({ id, sentiment, fingerprint }) => ({
    updateOne: { filter: { _id: id, ...accepted, "relevance.fingerprint": fingerprint }, update: { $set: { sentiment } } },
  })));
}
