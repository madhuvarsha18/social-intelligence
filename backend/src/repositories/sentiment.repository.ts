import type { PipelineStage, Types } from "mongoose";
import type { Sentiment } from "../models/Sentiment";
import { CommentModel } from "../models/Comment";
import { accepted } from "../models/Relevance";
import { SocialPostModel } from "../models/SocialPost";
import { eligibleComments } from "./eligible-comments";
import type { PostScope } from "./post.repository";

const EXAMPLES_PER_SENTIMENT = 3;
interface Row { platform: string; sentiment: string; count: number }
interface QuoteRow { platform: string; text: string; postUrl: string; likes: number; postedAt: Date }

export function commentScope(scope: PostScope) {
  const { _id, ...rest } = scope;
  return _id ? { ...rest, postId: _id } : rest;
}

export async function countSentiments(brandId: Types.ObjectId, scope: PostScope = {}) {
  const pipeline: PipelineStage[] = [
    { $group: { _id: { platform: "$platform", sentiment: { $ifNull: ["$sentiment", "unclassified"] } }, count: { $sum: 1 } } },
    { $project: { _id: 0, platform: "$_id.platform", sentiment: "$_id.sentiment", count: 1 } },
  ];
  const [posts, comments] = await Promise.all([
    SocialPostModel.aggregate<Row>([{ $match: { brandId, ...accepted, ...scope } }, ...pipeline]),
    CommentModel.aggregate<Row>([...eligibleComments({ brandId, ...commentScope(scope) }), ...pipeline]),
  ]);
  return [...posts, ...comments];
}

export async function findSentimentExamples(brandId: Types.ObjectId, sentiment: Sentiment, scope: PostScope = {}, limit = EXAMPLES_PER_SENTIMENT) {
  const [posts, comments] = await Promise.all([
    SocialPostModel.find({ brandId, sentiment, ...accepted, ...scope }).sort({ likes: -1 }).limit(limit)
      .select("platform title text url likes postedAt").lean(),
    CommentModel.aggregate<QuoteRow>([
      ...eligibleComments({ brandId, sentiment, ...commentScope(scope) }),
      { $sort: { likes: -1 } }, { $limit: limit }, { $project: { platform: 1, text: 1, postUrl: 1, likes: 1, postedAt: 1 } },
    ]),
  ]);
  return [
    ...posts.map((post) => ({ platform: post.platform, text: post.title || post.text, url: post.url, likes: post.likes, postedAt: post.postedAt, kind: "post" as const })),
    ...comments.map((comment) => ({ platform: comment.platform, text: comment.text, url: comment.postUrl, likes: comment.likes, postedAt: comment.postedAt, kind: "comment" as const })),
  ];
}
