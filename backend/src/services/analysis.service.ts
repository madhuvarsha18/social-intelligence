import type { NewBrand } from "../models/Brand";
import { findBrandByName, insertBrand } from "../repositories/brand.repository";
import { findAllPostsByBrand, findPostsByBrand, summarisePostsByPlatform } from "../repositories/post.repository";
import { getBrand } from "./brand.service";
import { buildTimeline, findFrequentTerms, findTopCommunities, rankByEngagement } from "./insights.service";
import { collectMentions } from "./mention.service";

const RECENT_POST_COUNT = 20;

export async function getAnalysis(brandId: string) {
  const brand = await getBrand(brandId);
  const [platforms, recentPosts, allPosts] = await Promise.all([
    summarisePostsByPlatform(brand._id),
    findPostsByBrand(brandId, RECENT_POST_COUNT),
    findAllPostsByBrand(brand._id),
  ]);
  const insights = {
    timeline: buildTimeline(allPosts, new Date()),
    terms: findFrequentTerms(allPosts, brand.searchQuery),
    communities: findTopCommunities(allPosts),
    topPosts: rankByEngagement(allPosts),
  };
  return { brand, platforms, recentPosts, insights };
}

/** The UI entry point: reuse or create the tracked name, collect, then summarise. */
export async function runAnalysis(request: NewBrand) {
  const brand = (await findBrandByName(request.name)) ?? (await insertBrand(request));
  const brandId = String(brand._id);
  const sources = await collectMentions(brandId);
  return { sources, ...(await getAnalysis(brandId)) };
}
