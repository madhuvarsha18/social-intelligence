import { findAllPostsByBrand } from "../repositories/post.repository";
import type { getBrand } from "./brand.service";
import { getCompetitorComparison } from "./competitor.service";
import { getComplaintSummary } from "./complaint.service";
import { buildTimeline, findFrequentTerms, findTopCommunities, rankByEngagement } from "./insights.service";
import { getNewsSummary } from "./news.service";
import { getSentimentSummary } from "./sentiment.service";
import { hospitalQueries, resolveHospital } from "./hospital.identity";

/** Everything the dashboard shows beyond the basic totals, grouped by dashboard section. */
export async function buildInsights(brand: Awaited<ReturnType<typeof getBrand>>, allPosts: Awaited<ReturnType<typeof findAllPostsByBrand>>) {
  const [sentiment, complaints, news, comparison] = await Promise.all([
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
      terms: findFrequentTerms(allPosts, hospitalQueries(resolveHospital(brand)).reddit.join(" ")),
      communities: findTopCommunities(allPosts),
    },
    competitors: comparison,
    topPosts: rankByEngagement(allPosts),
  };
}
