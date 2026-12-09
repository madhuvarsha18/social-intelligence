import type { Model, Types } from "mongoose";
import type { Sentiment } from "../models/Sentiment";
import { CommentModel } from "../models/Comment";
import { SocialPostModel } from "../models/SocialPost";

const EXAMPLES_PER_SENTIMENT = 3;

async function countByPlatformAndSentiment(model: Model<any>, brandId: Types.ObjectId) {
  return model.aggregate<{ platform: string; sentiment: string; count: number }>([
    { $match: { brandId, sentiment: { $exists: true } } },
    { $group: { _id: { platform: "$platform", sentiment: "$sentiment" }, count: { $sum: 1 } } },
    { $project: { _id: 0, platform: "$_id.platform", sentiment: "$_id.sentiment", count: 1 } },
  ]);
}

export async function countSentiments(brandId: Types.ObjectId) {
  const [posts, comments] = await Promise.all([
    countByPlatformAndSentiment(SocialPostModel, brandId),
    countByPlatformAndSentiment(CommentModel, brandId),
  ]);
  return [...posts, ...comments];
}

/** The most-liked posts and comments with a given sentiment. */
export async function findSentimentExamples(brandId: Types.ObjectId, sentiment: Sentiment) {
  const filter = { brandId, sentiment };
  const [posts, comments] = await Promise.all([
    SocialPostModel.find(filter).sort({ likes: -1 }).limit(EXAMPLES_PER_SENTIMENT).select("platform title text url likes").lean(),
    CommentModel.find(filter).sort({ likes: -1 }).limit(EXAMPLES_PER_SENTIMENT).select("platform text postUrl likes").lean(),
  ]);
  return [
    ...posts.map((post) => ({ platform: post.platform, text: post.title || post.text, url: post.url, likes: post.likes, kind: "post" as const })),
    ...comments.map((comment) => ({ platform: comment.platform, text: comment.text, url: comment.postUrl, likes: comment.likes, kind: "comment" as const })),
  ];
}
