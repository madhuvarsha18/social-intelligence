import { env } from "../config/env";
import { logger } from "../config/logger";
import type { Platform } from "../models/SocialPost";
import { findPostsByBrand, upsertPosts } from "../repositories/post.repository";
import { AppError } from "../utils/app-error";
import { getBrand } from "./brand.service";
import { MonidClient } from "./monid.client";
import type { CollectedPost } from "./post.types";
import { processPosts } from "./processing.service";
import { searchRedditPosts } from "./reddit.service";
import { searchYoutubeVideos } from "./youtube.service";

const monidClient = new MonidClient({ apiKey: env.MONID_API_KEY });

const COLLECTORS: Record<Platform, (client: MonidClient, query: string) => Promise<CollectedPost[]>> = {
  reddit: searchRedditPosts,
  youtube: searchYoutubeVideos,
};

type Brand = Awaited<ReturnType<typeof getBrand>>;

async function collectFromPlatform(brand: Brand, platform: Platform) {
  try {
    const posts = processPosts(await COLLECTORS[platform](monidClient, brand.searchQuery));
    const result = await upsertPosts(posts.map((post) => ({ ...post, brandId: brand._id })));
    logger.info({ brandId: brand._id, platform, fetched: posts.length, ...result }, "mentions collected");
    return { platform, isSuccessful: true, fetched: posts.length, ...result };
  } catch (error) {
    logger.error({ err: error, brandId: brand._id, platform }, "collection failed");
    return { platform, isSuccessful: false, fetched: 0, added: 0, updated: 0 };
  }
}

/** Collects every platform in parallel; one failing source does not lose the others. */
export async function collectMentions(brandId: string) {
  const brand = await getBrand(brandId);
  const platforms = Object.keys(COLLECTORS) as Platform[];
  const results = await Promise.all(platforms.map((platform) => collectFromPlatform(brand, platform)));
  if (results.every((result) => !result.isSuccessful)) {
    throw new AppError(502, "No data source could be reached");
  }
  return results;
}

export async function listMentions(brandId: string, limit: number) {
  await getBrand(brandId);
  return findPostsByBrand(brandId, limit);
}
