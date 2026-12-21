import { BrandModel, type NewBrand } from "../models/Brand";
import { SocialPostModel } from "../models/SocialPost";
import { CommentModel } from "../models/Comment";
import { NewsItemModel } from "../models/NewsItem";
import { findBrandByName } from "../repositories/brand.repository";
import { countStoredReviews, findAllPostsByBrand, summarizeVerifiedPosts } from "../repositories/post.repository";
import { getBrand } from "./brand.service";
import { POSTS_FOR_COMMENTS_PER_PLATFORM } from "./competitor.service";
import { refreshDiscovery } from "./competitor.registry";
import { enrichBrand } from "./enrichment.service";
import { hospitalQueries, normalise, resolveHospital } from "./hospital.identity";
import { buildInsights } from "./insights.builder";
import { collectMentions } from "./mention.service";
import { refreshNews } from "./news.service";
import { AppError } from "../utils/app-error";
import { openhandleClient } from "./openhandle.client";

export async function getAnalysis(brandId: string) {
  const brand = await getBrand(brandId);
  const identity = resolveHospital(brand);
  const [posts, legacyPosts, legacyComments, legacyNews, storedReviews] = await Promise.all([
    findAllPostsByBrand(brand._id),
    SocialPostModel.countDocuments({ brandId: brand._id, relevance: { $exists: false } }),
    CommentModel.countDocuments({ brandId: brand._id, relevance: { $exists: false } }),
    NewsItemModel.countDocuments({ brandId: brand._id, relevance: { $exists: false } }),
    countStoredReviews(brand._id),
  ]);
  const platforms = summarizeVerifiedPosts(posts);
  const insights = await buildInsights(brand, posts);
  return {
    brand: { _id: brand._id, name: brand.name, searchQuery: hospitalQueries(identity).reddit[0], isClient: brand.isClient },
    identity: { name: identity.name, market: identity.market, unitId: identity.unitId, verified: identity.verified,
      units: identity.units.map(({ id, name }) => ({ id, name })) },
    platforms, recentPosts: posts.slice(0, 20), insights,
    sources: brand.collectionSnapshot?.latestSources ?? brand.collectionSnapshot?.sources,
    openhandleMode: openhandleClient.mode,
    storedReviews,
    isSentimentComplete: brand.analysisStatus?.sentiment,
    isNewsComplete: brand.analysisStatus?.news,
    isCompetitorsComplete: brand.discovery ? brand.discovery.status === "current" : undefined,
    relevance: {
      legacyPending: legacyPosts + legacyComments + legacyNews > 0,
      legacyCounts: { posts: legacyPosts, comments: legacyComments, news: legacyNews },
      hasCollection: Boolean(brand.collectionSnapshot || platforms.length),
    },
  };
}

async function trackedBrand(request: NewBrand) {
  const identity = resolveHospital(request);
  if (!identity.verified && !identity.market && normalise(request.name).split(" ").length === 1) {
    throw new AppError(400, "Enter the full hospital name or add a city to disambiguate the search");
  }
  const found = await findBrandByName(request.name);
  const savedLocation = found ? (found.location || resolveHospital(found).market) : undefined;
  if (found && request.location && savedLocation && !identity.verified &&
    normalise(request.location) !== normalise(savedLocation)) {
    const name = `${request.name} (${request.location})`;
    return BrandModel.findOneAndUpdate({ name }, { $setOnInsert: { ...request, name, hospitalIdentity: identity } }, { upsert: true, returnDocument: "after" }).lean();
  }
  if (found && request.location && !savedLocation) {
    return BrandModel.findByIdAndUpdate(found._id, { $set: { location: request.location, hospitalIdentity: identity } }, { returnDocument: "after" }).lean();
  }
  if (found) return found;
  return BrandModel.findOneAndUpdate({ name: request.name }, { $setOnInsert: {
    ...request, searchQuery: hospitalQueries(identity).reddit[0], hospitalIdentity: identity,
  } }, { upsert: true, returnDocument: "after" }).lean();
}

export async function runAnalysis(request: NewBrand) {
  const record = await trackedBrand(request);
  if (!record) throw new AppError(503, "Unable to prepare the hospital analysis");
  const brand = await getBrand(String(record._id));
  // Discovery overlaps source collection. Failure leaves the previous registry readable.
  const discovery = refreshDiscovery(brand).catch(() => false);
  const sources = await collectMentions(String(brand._id)).catch(async (error) => { await discovery; throw error; });
  const refreshed = await getBrand(String(brand._id));
  const [sentiment, news, isCompetitorsComplete] = await Promise.all([
    enrichBrand(refreshed, POSTS_FOR_COMMENTS_PER_PLATFORM).catch(() => false),
    refreshNews(refreshed).catch(() => false),
    discovery,
  ]);
  const isSentimentComplete = sentiment && !sources.some(({ relevancePending }) => relevancePending);
  await BrandModel.updateOne({ _id: brand._id }, { $set: { analysisStatus: { sentiment: isSentimentComplete, news } } });
  return { ...(await getAnalysis(String(brand._id))), sources, isSentimentComplete, isNewsComplete: news, isCompetitorsComplete };
}
