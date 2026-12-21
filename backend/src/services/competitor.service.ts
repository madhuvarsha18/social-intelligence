import { env } from "../config/env";
import { BrandModel, type BrandRecord } from "../models/Brand";
import { CompetitorModel } from "../models/Competitor";
import type { Types } from "mongoose";
import { AppError } from "../utils/app-error";
import { getBrand } from "./brand.service";
import { buildComparison, comparisonCohort, COMPARED_THEMES } from "./comparison.summary";
import { getBrandMetrics } from "./competitor.metrics";
import { analysisForPeer, listTracked, registerManual, unregister } from "./competitor.registry";
import { enrichBrand } from "./enrichment.service";
import { collectMentions } from "./mention.service";
import { refreshNews } from "./news.service";

export const POSTS_FOR_COMMENTS_PER_PLATFORM = 2;
const comparisonRules = {
  days: env.HOSPITAL_COMPARE_DAYS,
  minLabelled: env.HOSPITAL_COMPARE_MIN_LABELLED,
  minComplaints: env.HOSPITAL_COMPARE_MIN_COMPLAINTS,
  minCoverage: env.HOSPITAL_COMPARE_MIN_COVERAGE,
};

type Brand = BrandRecord & { _id: Types.ObjectId };

export async function addCompetitor(brandId: string, name: string, location?: string) {
  await registerManual(await getBrand(brandId), name, location);
}

export async function removeCompetitor(brandId: string, competitorId: string) {
  await unregister(await getBrand(brandId), competitorId);
}

export async function refreshCompetitorSample(brandId: string, competitorId: string): Promise<boolean> {
  const brand = await getBrand(brandId);
  const peer = await CompetitorModel.findOne({ _id: competitorId, targetId: brand._id, status: { $ne: "removed" } }).lean();
  if (!peer) throw new AppError(404, "Competitor not found");
  const peerId = await analysisForPeer(peer);
  const subject = await getBrand(String(peerId));
  const sources = await collectMentions(String(peerId), "comparison");
  const refreshed = await getBrand(String(peerId));
  const [enrichment, news] = await Promise.allSettled([
    enrichBrand(refreshed, POSTS_FOR_COMMENTS_PER_PLATFORM),
    refreshNews(subject),
  ]);
  await BrandModel.updateOne({ _id: peerId }, { $set: {
    analysisStatus: { sentiment: enrichment.status === "fulfilled" && enrichment.value, news: news.status === "fulfilled" && news.value },
  } });
  return sources.every(({ isSuccessful, relevancePending }) => isSuccessful && !relevancePending)
    && enrichment.status === "fulfilled" && enrichment.value;
}

export async function getCompetitorComparison(brand: Brand) {
  const entries = await listTracked(brand._id);
  const linked = entries.flatMap((peer) => peer.status === "operational" && peer.analysisId &&
    peer.verifiedAt && Date.now() - +peer.verifiedAt <= env.HOSPITAL_DISCOVERY_TTL_DAYS * 86_400_000 ? [peer.analysisId] : []);
  const records = await BrandModel.find({ _id: { $in: linked, $ne: brand._id } }).lean();
  const index = new Map(records.map((peer) => [String(peer._id), peer]));
  const peers = entries.map((peer) => index.get(String(peer.analysisId)));
  const uniquePeers = [...index.values()];
  const all = [brand, ...uniquePeers];
  const cohort = comparisonCohort(all.map(({ collectionSnapshot }) => collectionSnapshot), new Date(), comparisonRules);
  const [you, ...others] = await Promise.all(all.map((item, position) => getBrandMetrics(item, position === 0, cohort, cohort.participants[position])));
  const comparison = buildComparison(you, others, comparisonRules);
  return {
    ...comparison,
    themes: COMPARED_THEMES,
    methodology: {
      platforms: cohort.platforms, startAt: cohort.startAt, endAt: cohort.endAt, rules: comparisonRules,
      basis: cohort.basis, primarySampleAt: brand.collectionSnapshot?.collectedAt,
    },
    discovery: brand.discovery && {
      ...brand.discovery,
      stale: brand.discovery.status === "unavailable" || !brand.discovery.verifiedAt ||
        Date.now() - +brand.discovery.verifiedAt > env.HOSPITAL_DISCOVERY_TTL_DAYS * 86_400_000,
    },
    competitors: entries.map((peer, position) => {
      const record = peers[position];
      const sample = record?.collectionSnapshot;
      const metrics = comparison.brands.find(({ id }) => id === String(record?._id));
      const tracked = peer as typeof peer & { hospital?: { specialties: string[]; sources: string[]; positioning?: string }; verifiedAt?: Date };
      const stale = Boolean(tracked.verifiedAt && Date.now() - +tracked.verifiedAt > env.HOSPITAL_DISCOVERY_TTL_DAYS * 86_400_000);
      return {
        id: String(peer._id), analysisId: record ? String(record._id) : undefined, name: peer.name, location: peer.location,
        status: peer.status, origin: peer.origin, discoveredAt: peer.discoveredAt, verifiedAt: tracked.verifiedAt, stale,
        specialties: tracked.hospital?.specialties ?? [], overlap: peer.overlap, sources: tracked.hospital?.sources ?? [],
        positioning: tracked.hospital?.positioning, sampleAt: sample?.collectedAt,
        collection: sample?.sources.map(({ platform, isSuccessful, relevancePending }) => ({ platform, isSuccessful, relevancePending })),
        availability: metrics?.posts != null ? "comparable" : sample ? "no-common-coverage" : "no-sample",
        reason: peer.overlap.length ? `Same healthcare market with overlap in ${peer.overlap.join(", ")}.` : undefined,
      };
    }),
  };
}
