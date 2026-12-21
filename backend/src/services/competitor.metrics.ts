import type { Types } from "mongoose";
import { COMPLAINT_IDS } from "../models/Complaint";
import type { CollectionSnapshot } from "../models/Brand";
import { accepted } from "../models/Relevance";
import { SocialPostModel } from "../models/SocialPost";
import { countComplaintCategories, findCategorisedComplaints } from "../repositories/complaint.repository";
import { summarisePostsByPlatform, type PostScope } from "../repositories/post.repository";
import { countSentiments, findSentimentExamples } from "../repositories/sentiment.repository";
import type { BrandMetrics, Cohort, Evidence } from "./comparison.summary";
import { summariseSentimentCounts } from "./sentiment.summary";

interface MetricsBrand {
  _id: Types.ObjectId;
  name: string;
  collectionSnapshot?: CollectionSnapshot;
}

function metricSum(values: (number | undefined)[]) {
  const reported = values.filter((value): value is number => value !== undefined);
  return reported.length ? reported.reduce((sum, value) => sum + value, 0) : undefined;
}

export async function getBrandMetrics(brand: MetricsBrand, isClient: boolean, cohort: Cohort, included: boolean): Promise<BrandMetrics> {
  const result: BrandMetrics = {
    id: String(brand._id), name: brand.name, isClient, posts: null,
    engagement: {}, sentiment: { positive: 0, neutral: 0, negative: 0 }, sentimentByPlatform: [],
    eligibleItems: 0, complaints: {}, platforms: [], timeline: [], evidence: { positive: [], negative: [], complaints: {} },
  };
  if (!included || !brand.collectionSnapshot || !cohort.startAt || !cohort.endAt) return result;
  const scope: PostScope = {
    _id: { $in: brand.collectionSnapshot.postIds }, postedAt: { $gte: cohort.startAt, $lte: cohort.endAt }, platform: { $in: cohort.platforms },
  };
  const [platforms, sentimentRows, complaints, posts, positive, negative, examples] = await Promise.all([
    summarisePostsByPlatform(brand._id, scope), countSentiments(brand._id, scope), countComplaintCategories(brand._id, scope),
    SocialPostModel.find({ brandId: brand._id, ...accepted, ...scope }).select("postedAt").lean(),
    findSentimentExamples(brand._id, "positive", scope, 2), findSentimentExamples(brand._id, "negative", scope, 2),
    findCategorisedComplaints(brand._id, 30, scope),
  ]);
  const monthCounts = new Map<string, number>();
  for (const { postedAt } of posts) {
    const month = postedAt.toISOString().slice(0, 7);
    monthCounts.set(month, (monthCounts.get(month) ?? 0) + 1);
  }
  const examplesFor = (items: Evidence[]) => items.filter(({ url }) => /^https?:\/\//i.test(url)).slice(0, 2)
    .map(({ platform, url, text }) => ({ platform, url, text: text.slice(0, 180) }));
  const sentiment = summariseSentimentCounts(sentimentRows);
  return {
    ...result, posts: posts.length,
    sentiment: sentiment.total, sentimentByPlatform: sentiment.byPlatform,
    eligibleItems: sentimentRows.reduce((total, row) => total + row.count, 0),
    engagement: Object.fromEntries((["likes", "comments", "views"] as const).map((key) => [key, metricSum(platforms.map((p) => p[key]))])),
    complaints, platforms: cohort.platforms.map((platform) => platforms.find((item) => item.platform === platform) ?? { platform, posts: 0 }),
    timeline: [...monthCounts].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count })),
    evidence: {
      positive: examplesFor(positive), negative: examplesFor(negative),
      complaints: Object.fromEntries(COMPLAINT_IDS.map((id) => [id, examplesFor(examples.filter((row) => row.category === id))])),
    },
  };
}
