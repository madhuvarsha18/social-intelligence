import type { Types } from "mongoose";
import { logger } from "../config/logger";
import {
  deleteBrandRecord,
  findBrandByName,
  findCompetitor,
  findCompetitors,
  insertBrand,
  markCompetitorsSuggested,
} from "../repositories/brand.repository";
import { deleteCommentsByBrand } from "../repositories/comment.repository";
import { deleteNewsByBrand } from "../repositories/news.repository";
import { deletePostsByBrand } from "../repositories/post.repository";
import { AppError } from "../utils/app-error";
import { getBrand } from "./brand.service";
import { buildComparison, COMPARED_THEMES } from "./comparison.summary";
import { getBrandMetrics } from "./competitor.metrics";
import { suggestCompetitors } from "./competitor.suggest";
import { enrichBrand } from "./enrichment.service";
import { llmClient } from "./llm.instance";
import { collectMentions } from "./mention.service";

const COMPETITOR_POSTS_PER_PLATFORM = 2;
const MAX_COMPETITORS = 5;

interface ClientBrand {
  _id: Types.ObjectId;
  name: string;
  searchQuery: string;
  competitorsSuggested?: boolean | null;
}

/** Asks the language model for competitors once per brand; the user can then add or remove any. */
export async function ensureCompetitors(brand: ClientBrand): Promise<void> {
  if (brand.competitorsSuggested || !llmClient) {
    return;
  }
  const suggestions = await suggestCompetitors(llmClient, brand.name, brand.searchQuery);
  for (const { name, searchQuery } of suggestions) {
    if (!(await findBrandByName(name))) {
      await insertBrand({ name, searchQuery, isClient: false, competitorOf: brand._id });
    }
  }
  await markCompetitorsSuggested(brand._id);
  logger.info({ brandId: brand._id, suggested: suggestions.length }, "competitors suggested");
}

async function refreshCompetitor(competitor: { _id: Types.ObjectId; name: string }) {
  await collectMentions(String(competitor._id));
  await enrichBrand(competitor, COMPETITOR_POSTS_PER_PLATFORM);
}

/** Collects every competitor in parallel; returns false if any one could not be refreshed. */
export async function refreshCompetitors(brand: ClientBrand): Promise<boolean> {
  try {
    await ensureCompetitors(brand);
    const results = await Promise.allSettled((await findCompetitors(brand._id)).map(refreshCompetitor));
    results.forEach((result) => result.status === "rejected" && logger.warn({ err: result.reason }, "competitor refresh failed"));
    return results.every((result) => result.status === "fulfilled");
  } catch (error) {
    logger.error({ err: error, brandId: brand._id }, "competitors failed");
    return false;
  }
}

export async function addCompetitor(brandId: string, name: string, location?: string) {
  const brand = await getBrand(brandId);
  if ((await findCompetitors(brand._id)).length >= MAX_COMPETITORS) {
    throw new AppError(400, `At most ${MAX_COMPETITORS} competitors can be tracked`);
  }
  if (await findBrandByName(name)) {
    throw new AppError(409, `"${name}" is already tracked`);
  }
  const competitor = await insertBrand({
    name,
    searchQuery: location ? `${name} ${location}` : name,
    isClient: false,
    competitorOf: brand._id,
  });
  await refreshCompetitor(competitor);
}

export async function removeCompetitor(brandId: string, competitorId: string) {
  const competitor = await findCompetitor(brandId, competitorId);
  if (!competitor) {
    throw new AppError(404, "Competitor not found");
  }
  await Promise.all([deletePostsByBrand(competitor._id), deleteCommentsByBrand(competitor._id), deleteNewsByBrand(competitor._id)]);
  await deleteBrandRecord(competitor._id);
}

export async function getCompetitorComparison(brand: ClientBrand) {
  const competitors = await findCompetitors(brand._id);
  const [you, ...peers] = await Promise.all([
    getBrandMetrics(brand, true),
    ...competitors.map((competitor) => getBrandMetrics(competitor, false)),
  ]);
  return { ...buildComparison(you, peers), themes: COMPARED_THEMES, competitors: competitors.map((c) => ({ id: String(c._id), name: c.name })) };
}
