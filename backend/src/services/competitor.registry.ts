import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { env } from "../config/env";
import { BrandModel, type BrandRecord } from "../models/Brand";
import { CompetitorModel, type CompetitorRecord } from "../models/Competitor";
import { findCompetitors } from "../repositories/brand.repository";
import { AppError } from "../utils/app-error";
import { discoverHospitals, discoveryProviders, verifyHospital, type DiscoveredHospital } from "./hospital.discovery";
import { contains, entityKey, hostOf, normalise, resolveHospital, type HospitalIdentity } from "./hospital.identity";
import { llmClient } from "./llm.instance";
import { monidClient } from "./monid.instance";

type Brand = BrandRecord & { _id: Types.ObjectId };
const retryAfterMs = 60 * 60 * 1000;
const discoveryLeaseMs = 3 * 60 * 1000;
const MAX_TRACKED = 12;

const providers = () => llmClient ? discoveryProviders(monidClient, llmClient) : undefined;

function sameHospital(entry: Pick<CompetitorRecord, "name" | "location" | "hospital">, candidate: HospitalIdentity) {
  if (entry.hospital?.id === candidate.id) return true;
  const sameName = [candidate.name, ...candidate.aliases].some((name) => normalise(name) === normalise(entry.name));
  if (sameName) {
    const place = entry.location ?? "";
    return !place || candidate.locations.some((location) => contains(normalise(place), location) || contains(normalise(location), place));
  }
  return Boolean(entry.hospital?.domains.some((domain) => candidate.domains.includes(domain))
    && entry.location && candidate.locations[0] && normalise(entry.location) === normalise(candidate.locations[0]));
}

/** Legacy links remain visible for review. They have no verified comparison status. */
export async function listTracked(targetId: Types.ObjectId) {
  const [registered, legacy] = await Promise.all([
    CompetitorModel.find({ targetId }).lean(),
    findCompetitors(targetId),
  ]);
  const legacyRows = legacy.filter((brand) => !registered.some((peer) =>
    String(peer.analysisId) === String(brand._id) || sameHospital(peer, resolveHospital(brand))))
    .map((brand) => ({
      _id: brand._id, targetId, key: `legacy-${brand._id}`, name: brand.name, analysisId: brand._id,
      location: resolveHospital(brand).market, overlap: [], origin: "legacy" as const, status: "unverified" as const,
      discoveredAt: brand._id.getTimestamp(),
    }));
  return [...registered.filter(({ status }) => status !== "removed"), ...legacyRows]
    .sort((a, b) => Number(b.status === "operational") - Number(a.status === "operational") ||
      b.overlap.length - a.overlap.length || a.name.localeCompare(b.name));
}

async function storeDiscovery(brand: Brand, candidate: DiscoveredHospital, origin: CompetitorRecord["origin"], now: Date) {
  const { identity, overlap, status } = candidate;
  const previous = (await CompetitorModel.find({ targetId: brand._id }).lean())
    .find((entry) => sameHospital(entry, identity) || (status !== "operational" && normalise(entry.name) === normalise(identity.name)
      && entry.hospital?.domains.some((domain) => identity.domains.includes(domain))));
  if (previous?.status === "removed" && origin !== "manual") return;
  const legacy = previous ? undefined : (await findCompetitors(brand._id))
    .find((old) => sameHospital({ name: old.name, location: resolveHospital(old).market }, identity));
  if (status !== "operational" && !previous && !legacy) return;
  const key = previous?.key ?? identity.id;
  await CompetitorModel.updateOne({ targetId: brand._id, key }, {
    $set: {
      name: identity.name, location: identity.locations[0], hospital: identity, overlap, status, verifiedAt: now,
      ...(legacy ? { analysisId: legacy._id } : {}),
      origin: previous?.origin === "manual" || origin === "manual" ? "manual" : origin,
    },
    $setOnInsert: { discoveredAt: legacy?._id.getTimestamp() ?? now },
  }, { upsert: true });
}

export async function refreshDiscovery(brand: Brand, manual = false): Promise<boolean> {
  const now = new Date();
  const ttl = env.HOSPITAL_DISCOVERY_TTL_DAYS * 86_400_000;
  const snapshot = brand.discovery;
  if (!manual && snapshot?.status === "current" && snapshot.verifiedAt && +now - +snapshot.verifiedAt < ttl) return true;
  if (!manual && snapshot?.attemptedAt && +now - +snapshot.attemptedAt < retryAfterMs) return false;

  const lease = new Date(+now + discoveryLeaseMs);
  const acquired = await BrandModel.updateOne({ _id: brand._id,
    $or: [{ discoveryLeaseUntil: { $exists: false } }, { discoveryLeaseUntil: { $lte: now } }],
  }, { $set: { discoveryLeaseUntil: lease, "discovery.attemptedAt": now } });
  if (!acquired.modifiedCount) return false;
  const current = async (status: "current" | "unavailable", reason?: string) => BrandModel.updateOne({ _id: brand._id, discoveryLeaseUntil: lease }, {
    $set: { "discovery.status": status, ...(status === "current" ? { "discovery.verifiedAt": now } : {}),
      ...(reason ? { "discovery.reason": reason } : {}) },
    $unset: { discoveryLeaseUntil: "", ...(status === "current" ? { "discovery.reason": "" } : {}) },
  });

  try {
    const provider = providers();
    if (!provider) throw Error("Contextual verification unavailable");
    let hospital = resolveHospital(brand);
    if (!hospital.verified) {
      const verified = await verifyHospital(provider, hospital);
      if (!verified) throw Error("Target hospital could not be verified");
      hospital = { ...verified.identity, id: hospital.id };
      await BrandModel.updateOne({ _id: brand._id }, { $set: { hospitalIdentity: hospital } });
    }
    if (hospital.unitId) {
      const unit = hospital.units.find(({ id }) => id === hospital.unitId)!;
      hospital = { ...hospital, name: unit.name, specialties: unit.specialties ?? hospital.specialties };
    }
    const existing = await CompetitorModel.find({ targetId: brand._id, status: { $ne: "removed" } }).sort({ verifiedAt: 1 }).lean();
    const recentSites = existing.flatMap((peer) => peer.hospital?.sources.slice(0, 1) ?? []);
    const discoveries = await discoverHospitals(provider, hospital, recentSites);
    let spaces = Math.max(0, MAX_TRACKED - existing.length);
    for (const candidate of discoveries) {
      if (candidate.status !== "operational" || existing.some((entry) => sameHospital(entry, candidate.identity))) {
        await storeDiscovery(brand, candidate, "discovered", now);
      } else if (candidate.status === "operational" && spaces > 0) {
        await storeDiscovery(brand, candidate, "discovered", now);
        spaces -= 1;
      }
    }
    // Missing results do not prove closure. Keep prior verified entries and their actual verification dates.
    await current("current");
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message.slice(0, 180) : "Competitor discovery failed";
    logger.warn({ brandId: brand._id, reason }, "hospital discovery unavailable; retained stored peers");
    await current("unavailable", reason);
    return false;
  }
}

export async function registerManual(brand: Brand, name: string, location?: string) {
  const target = resolveHospital(brand);
  const market = location || target.market;
  const input = resolveHospital({ name, location: market });
  if (target.id === input.id || [target.name, ...target.aliases].some((alias) => normalise(alias) === normalise(name))) {
    throw new AppError(400, "The primary organisation cannot be added as a competitor");
  }
  const existing = (await CompetitorModel.find({ targetId: brand._id, status: "operational" }).lean())
    .find((entry) => sameHospital(entry, input));
  if (existing) return;
  if ((await listTracked(brand._id)).length >= MAX_TRACKED) throw new AppError(400, `At most ${MAX_TRACKED} competitors can be tracked`);
  const provider = providers();
  let verified: DiscoveredHospital | undefined;
  try { if (provider) verified = await verifyHospital(provider, input); } catch { /* Keep the requested peer pending verification. */ }
  const now = new Date();
  if (verified && verified.identity.market && target.market &&
    normalise(verified.identity.market) === normalise(target.market)) {
    const overlap = target.specialties.filter((specialty) => verified!.identity.specialties.includes(specialty));
    if (overlap.length && !verified.identity.domains.some((domain) => target.domains.includes(domain))) {
      await storeDiscovery(brand, { ...verified, overlap }, "manual", now);
      return;
    }
  }
  const key = entityKey(`${name} ${market ?? ""}`);
  await CompetitorModel.updateOne({ targetId: brand._id, key }, {
    $setOnInsert: { name, location: market, origin: "manual", overlap: [], discoveredAt: now },
    $set: { status: "unverified" },
  }, { upsert: true });
}

export async function unregister(target: Brand, competitorId: string) {
  const entry = await CompetitorModel.findOneAndUpdate({ _id: competitorId, targetId: target._id, status: { $ne: "removed" } },
    { $set: { status: "removed" } });
  if (entry) return;
  const legacy = (await findCompetitors(target._id)).find((peer) => String(peer._id) === competitorId);
  if (!legacy) throw new AppError(404, "Competitor not found");
  await CompetitorModel.updateOne({ targetId: target._id, key: `legacy-${competitorId}` }, { $set: { status: "removed" },
    $setOnInsert: { name: legacy.name, analysisId: legacy._id, location: resolveHospital(legacy).market,
      origin: "legacy", overlap: [], discoveredAt: legacy._id.getTimestamp() },
  }, { upsert: true });
}

export async function analysisForPeer(entry: CompetitorRecord) {
  if (!entry.hospital || entry.status !== "operational") {
    throw new AppError(409, "Hospital verification is required before collecting a comparison sample");
  }
  if (!entry.verifiedAt || Date.now() - +entry.verifiedAt > env.HOSPITAL_DISCOVERY_TTL_DAYS * 86_400_000) {
    throw new AppError(409, "Refresh competitor verification before collecting a new sample");
  }
  const hospital = entry.hospital;
  const searchQuery = `${hospital.name} ${hospital.locations[0] ?? hospital.market ?? ""}`.trim();
  let brand = entry.analysisId ? await BrandModel.findById(entry.analysisId).lean() : null;
  if (brand && brand.hospitalIdentity && brand.hospitalIdentity.id !== hospital.id) brand = null;
  if (!brand) brand = await BrandModel.findOne({ "hospitalIdentity.id": hospital.id }).lean();
  if (!brand) {
    const name = `${hospital.name} (${hospital.locations[0] ?? hospital.market ?? hostOf(hospital.sources[0])})`;
    brand = await BrandModel.findOneAndUpdate({ name }, { $setOnInsert: {
      searchQuery, location: hospital.market, hospitalIdentity: hospital, competitorOf: entry.targetId, isClient: false,
    } }, { upsert: true, returnDocument: "after" }).lean();
  }
  if (!brand) throw new AppError(503, "Unable to prepare the competitor analysis");
  await Promise.all([
    BrandModel.updateOne({ _id: brand._id }, { $set: { hospitalIdentity: hospital } }),
    CompetitorModel.updateOne({ targetId: entry.targetId, key: entry.key }, { $set: { analysisId: brand._id } }),
  ]);
  return brand._id;
}

