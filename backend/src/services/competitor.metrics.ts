import type { Types } from "mongoose";
import { countComplaintCategories } from "../repositories/complaint.repository";
import { summarisePostsByPlatform } from "../repositories/post.repository";
import { countSentiments } from "../repositories/sentiment.repository";
import type { BrandMetrics } from "./comparison.summary";
import { summariseSentimentCounts } from "./sentiment.summary";

interface MetricsBrand {
  _id: Types.ObjectId;
  name: string;
}

/** The numbers used to compare one brand with the others. Reach is views, likes and comments. */
export async function getBrandMetrics(brand: MetricsBrand, isClient: boolean): Promise<BrandMetrics> {
  const [platforms, sentimentRows, complaints] = await Promise.all([
    summarisePostsByPlatform(brand._id),
    countSentiments(brand._id),
    countComplaintCategories(brand._id),
  ]);
  const totalOf = (field: "posts" | "views" | "likes" | "comments") =>
    platforms.reduce((sum: number, platform) => sum + platform[field], 0);
  return {
    id: String(brand._id),
    name: brand.name,
    isClient,
    posts: totalOf("posts"),
    reach: totalOf("views") + totalOf("likes") + totalOf("comments"),
    sentiment: summariseSentimentCounts(sentimentRows).total,
    complaints,
  };
}
