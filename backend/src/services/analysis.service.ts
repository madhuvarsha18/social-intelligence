import type { NewBrand } from "../models/Brand";
import { findBrandByName, insertBrand } from "../repositories/brand.repository";
import { findPostsByBrand, summarisePostsByPlatform } from "../repositories/post.repository";
import { getBrand } from "./brand.service";
import { refreshCompetitors } from "./competitor.service";
import { enrichBrand } from "./enrichment.service";
import { buildInsights } from "./insights.builder";
import { collectMentions } from "./mention.service";
import { refreshNews } from "./news.service";
import { logger } from "../config/logger";

const RECENT_POST_COUNT = 20;
const CLIENT_POSTS_PER_PLATFORM = 4;

export async function getAnalysis(brandId: string) {
  const brand = await getBrand(brandId);
  const [platforms, recentPosts, insights] = await Promise.all([
    summarisePostsByPlatform(brand._id),
    findPostsByBrand(brandId, RECENT_POST_COUNT),
    buildInsights(brand),
  ]);
  return { brand, platforms, recentPosts, insights };
}

/** News is an extra: a failed search is logged and reported, not allowed to fail the analysis. */
async function tryRefreshNews(brand: Awaited<ReturnType<typeof getBrand>>): Promise<boolean> {
  try {
    await refreshNews(brand);
    return true;
  } catch (error) {
    logger.error({ err: error, brandId: brand._id }, "news failed");
    return false;
  }
}

/** The UI entry point: reuse or create the tracked name, collect, enrich, then summarise. */
export async function runAnalysis(request: NewBrand) {
  const found = (await findBrandByName(request.name)) ?? (await insertBrand(request));
  const brand = await getBrand(String(found._id));
  const sources = await collectMentions(String(brand._id));
  const [isSentimentComplete, isNewsComplete, isCompetitorsComplete] = await Promise.all([
    enrichBrand(brand, CLIENT_POSTS_PER_PLATFORM),
    tryRefreshNews(brand),
    refreshCompetitors(brand),
  ]);
  const completeness = { isSentimentComplete, isNewsComplete, isCompetitorsComplete };
  return { sources, ...completeness, ...(await getAnalysis(String(brand._id))) };
}
