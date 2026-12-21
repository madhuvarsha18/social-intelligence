import { logger } from "../config/logger";
import { BrandModel } from "../models/Brand";
import { PLATFORMS, type Platform } from "../models/SocialPost";
import { findPostsByBrand, storedPosts, upsertPosts } from "../repositories/post.repository";
import { AppError } from "../utils/app-error";
import { getBrand } from "./brand.service";
import { canonicalUrl, deduplicate, postKey } from "./content-key";
import { hospitalQueries, resolveHospital } from "./hospital.identity";
import { searchInstagramPosts } from "./instagram.service";
import { llmClient } from "./llm.instance";
import { monidClient } from "./monid.instance";
import { openhandleClient } from "./openhandle.client";
import { processPosts } from "./processing.service";
import { searchRedditPosts } from "./reddit.service";
import { classifyRelevance, verifiedAccount } from "./relevance.service";
import { searchTwitterPosts } from "./twitter.service";
import { searchYoutubeVideos } from "./youtube.service";
import type { CollectedPost } from "./post.types";

const collectors: Record<Platform, (query: string, onFetched?: (count: number) => void) => Promise<CollectedPost[]>> = {
  reddit: (query: string) => searchRedditPosts(monidClient, query),
  youtube: (query: string) => searchYoutubeVideos(monidClient, query),
  instagram: (query, onFetched) => searchInstagramPosts(openhandleClient, query, onFetched),
  twitter: (query, onFetched) => searchTwitterPosts(openhandleClient, query, onFetched),
};

export const activePlatforms = () => PLATFORMS.filter(
  (platform) => platform === "reddit" || platform === "youtube" || (openhandleClient.isConfigured && openhandleClient.mode !== "test"),
);

export async function collectMentions(brandId: string, mode: "full" | "comparison" = "full") {
  const brand = await getBrand(brandId);
  const hospital = resolveHospital(brand);
  const queries = hospitalQueries(hospital);
  const collectedAt = new Date();
  // One query per comparison platform. Extra MGM unit queries use free endpoints only.
  const batches = await Promise.all(PLATFORMS.map(async (platform) => {
    const selected = mode === "comparison" ? queries[platform].slice(0, 1) : queries[platform];
    const fetched: number[] = [];
    const outcomes = await Promise.allSettled([...new Set(selected)].map(async (query, index) => {
      const posts = await collectors[platform](query, (count) => { fetched[index] = count; });
      fetched[index] ??= posts.length;
      return posts;
    }));
    const first = outcomes[0];
    const outcomePosts = outcomes.flatMap((outcome) => outcome.status === "fulfilled" ? outcome.value.slice(0, 10) : []);
    return { platform, first, outcomePosts, firstFetched: fetched[0] ?? 0, fetched: fetched.reduce((sum, count) => sum + count, 0),
      isSuccessful: outcomes.every((outcome) => outcome.status === "fulfilled") };
  }));
  const prepared = await Promise.all(batches.map(async ({ platform, first, outcomePosts, isSuccessful, fetched, firstFetched }) => {
    const normalise = (post: typeof outcomePosts[number]) => postKey(platform, post.url, post.externalId);
    const distinct = deduplicate(deduplicate(processPosts(outcomePosts), (post) => post.externalId), normalise);
    const items = distinct.flatMap(({ providerAccounts, ...post }) => {
      const url = canonicalUrl(post.url);
      if (!url || !Number.isFinite(+post.postedAt)) return [];
      const officialAccount = verifiedAccount(hospital, platform, providerAccounts ?? []);
      return [{ ...post, url, officialAccount, contentKey: normalise(post) }];
    });
    const previous = await storedPosts(brand._id, platform, items.map(({ contentKey }) => contentKey), items.map(({ externalId }) => externalId));
    const keyMap = new Map(previous.map((post) => [post.contentKey, post]));
    const idMap = new Map(previous.map((post) => [post.externalId, post]));
    const candidates = deduplicate(items.map((post) => ({
      post, input: { platform, title: post.title, text: post.text, source: post.community, url: post.url, postedAt: post.postedAt, officialAccount: post.officialAccount },
      previous: keyMap.get(post.contentKey) ?? idMap.get(post.externalId),
    })), ({ post, previous }) => previous ? String(previous._id) : post.contentKey);
    return { platform, isSuccessful, first, candidates, fetched, firstFetched };
  }));
  const decisions = await classifyRelevance(prepared.flatMap(({ candidates }) => candidates.map(({ input, previous }) => ({ input, previous: previous?.relevance }))), hospital, llmClient);
  let index = 0;
  const saved = await Promise.all(prepared.map(async ({ platform, isSuccessful, first, candidates, fetched, firstFetched }) => {
    const items = candidates.map(({ post, previous }) => ({ post: { ...post, brandId: brand._id, relevance: decisions[index++] }, previous }));
    const result = await upsertPosts(items);
    const firstKeys = new Set(first?.status === "fulfilled" ? first.value.slice(0, 10).map((post) => postKey(platform, post.url, post.externalId)) : []);
    const firstPosts = (await storedPosts(brand._id, platform, [...firstKeys], []))
      .filter((post) => post.relevance?.relevanceStatus === "relevant");
    const counts = (sample: typeof items) => ({
      verified: sample.filter(({ post }) => post.relevance.relevanceStatus === "relevant").length,
      rejected: sample.filter(({ post }) => post.relevance.relevanceStatus === "irrelevant").length,
      pendingReview: sample.filter(({ post }) => post.relevance.relevanceStatus === "uncertain").length,
    });
    const snapshotSource = {
      platform, isSuccessful: first?.status === "fulfilled", fetched: firstFetched,
      added: result.added, updated: result.updated,
      ...counts(items.filter(({ post }) => firstKeys.has(post.contentKey))),
      providerMode: platform === "instagram" || platform === "twitter" ? openhandleClient.mode : undefined,
      relevancePending: items.some(({ post }) => firstKeys.has(post.contentKey) && post.relevance.method === "deferred"),
      unavailableReason: first?.status === "rejected" && (platform === "instagram" || platform === "twitter")
        ? openhandleFailure(first.reason) : undefined,
    };
    return { snapshotSource, source: { ...snapshotSource, ...counts(items), isSuccessful, fetched,
      relevancePending: items.some(({ post }) => post.relevance.method === "deferred") }, postIds: firstPosts.map((post) => post._id) };
  }));
  if (batches.every(({ outcomePosts, first }) => first?.status === "rejected" && outcomePosts.length === 0)) {
    await BrandModel.updateOne({ _id: brand._id, $or: [{ "collectionSnapshot.collectedAt": { $exists: false } }, { "collectionSnapshot.collectedAt": { $lte: collectedAt } }] },
      { $set: { collectionSnapshot: { collectedAt, sources: saved.map(({ snapshotSource }) => snapshotSource), latestSources: saved.map(({ source }) => source), postIds: [] } } });
    throw new AppError(502, "No data source could be reached");
  }
  await BrandModel.updateOne({ _id: brand._id, $or: [{ "collectionSnapshot.collectedAt": { $exists: false } }, { "collectionSnapshot.collectedAt": { $lte: collectedAt } }] },
    { $set: { collectionSnapshot: { collectedAt, sources: saved.map(({ snapshotSource }) => snapshotSource), latestSources: saved.map(({ source }) => source), postIds: saved.flatMap(({ postIds }) => postIds) } } });
  const sources = saved.map(({ source }) => source);
  logger.info({ brandId, sources }, "hospital mentions collected");
  return sources;
}

export async function listMentions(brandId: string, limit: number) {
  await getBrand(brandId);
  return findPostsByBrand(brandId, limit);
}

function openhandleFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/live credentials/.test(message)) return "Openhandle test credentials cannot collect live posts";
  if (/OPENHANDLE_API_KEY/.test(message)) return "Openhandle credentials are not configured";
  if (/status (401|403)\b/.test(message)) return "Openhandle rejected the credential";
  if (/status (402|429)\b/.test(message)) return "Openhandle quota or account limit reached";
  return "Openhandle could not return usable results";
}
