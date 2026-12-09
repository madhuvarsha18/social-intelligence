import type { Types } from "mongoose";
import { findAllPostsByBrand } from "../repositories/post.repository";
import { getCompetitorComparison } from "./competitor.service";
import { getComplaintSummary } from "./complaint.service";
import { buildTimeline, findFrequentTerms, findTopCommunities, rankByEngagement } from "./insights.service";
import { getNewsSummary } from "./news.service";
import { getSentimentSummary } from "./sentiment.service";

interface InsightBrand {
  _id: Types.ObjectId;
  name: string;
  searchQuery: string;
}

/** Everything the dashboard shows beyond the basic totals, grouped by dashboard section. */
export async function buildInsights(brand: InsightBrand) {
  const [allPosts, sentiment, complaints, news, comparison] = await Promise.all([
    findAllPostsByBrand(brand._id),
    getSentimentSummary(brand._id),
    getComplaintSummary(brand._id),
    getNewsSummary(brand._id),
    getCompetitorComparison(brand),
  ]);
  return {
    sentiment,
    complaints,
    trends: {
      news,
      timeline: buildTimeline(allPosts, new Date()),
      terms: findFrequentTerms(allPosts, brand.searchQuery),
      communities: findTopCommunities(allPosts),
    },
    competitors: comparison,
    topPosts: rankByEngagement(allPosts),
  };
}
