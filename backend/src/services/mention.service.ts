import { logger } from "../config/logger";
import type { Platform } from "../models/SocialPost";
import { findPostsByBrand, upsertPosts } from "../repositories/post.repository";
import { AppError } from "../utils/app-error";
import { getBrand } from "./brand.service";
import { monidClient } from "./monid.instance";
import type { MonidClient } from "./monid.client";
import type { CollectedPost } from "./post.types";
import { searchInstagramPosts } from "./instagram.service";
import { openhandleClient } from "./openhandle.client";
import { processPosts } from "./processing.service";
import { searchTwitterPosts } from "./twitter.service";
import { searchRedditPosts } from "./reddit.service";
import { searchYoutubeVideos } from "./youtube.service";

const COLLECTORS: Record<Platform, (client: MonidClient, query: string) => Promise<CollectedPost[]>> = {
  reddit: searchRedditPosts,
  youtube: searchYoutubeVideos,
  instagram: (_client, query) => searchInstagramPosts(openhandleClient, query),
  twitter: (_client, query) => searchTwitterPosts(openhandleClient, query),
};

const OPENHANDLE_PLATFORMS: Platform[] = ["instagram", "twitter"];

/** Openhandle platforms are optional: they are only collected when its key is configured. */
export const activePlatforms = (): Platform[] =>
  (Object.keys(COLLECTORS) as Platform[]).filter(
    (platform) => !OPENHANDLE_PLATFORMS.includes(platform) || openhandleClient.isConfigured,
  );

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
  const results = await Promise.all(activePlatforms().map((platform) => collectFromPlatform(brand, platform)));
  if (results.every((result) => !result.isSuccessful)) {
    throw new AppError(502, "No data source could be reached");
  }
  return results;
}

export async function listMentions(brandId: string, limit: number) {
  await getBrand(brandId);
  return findPostsByBrand(brandId, limit);
}
