import { model, Schema, type Types } from "mongoose";
import type { HospitalIdentity } from "../services/hospital.identity";
import type { Platform } from "./SocialPost";

export interface CollectionSource {
  platform: Platform;
  isSuccessful: boolean;
  fetched: number;
  added: number;
  updated: number;
  relevancePending: boolean;
  unavailableReason?: string;
  providerMode?: "test" | "live" | "unconfigured" | "unknown";
  verified?: number;
  rejected?: number;
  pendingReview?: number;
}

export interface CollectionSnapshot {
  collectedAt: Date;
  postIds: Types.ObjectId[];
  sources: CollectionSource[];
  latestSources?: CollectionSource[];
}

export interface DiscoverySnapshot {
  attemptedAt: Date;
  verifiedAt?: Date;
  status: "current" | "unavailable";
  reason?: string;
}

export interface NewBrand {
  name: string;
  searchQuery: string;
  isClient: boolean;
  competitorOf?: Types.ObjectId;
  location?: string;
  hospitalIdentity?: HospitalIdentity;
}

export interface BrandRecord extends NewBrand {
  competitorsSuggested?: boolean;
  collectionSnapshot?: CollectionSnapshot;
  discovery?: DiscoverySnapshot;
  discoveryLeaseUntil?: Date;
  analysisStatus?: { sentiment: boolean; news: boolean };
}

const brandSchema = new Schema<BrandRecord>(
  {
    name: { type: String, required: true, unique: true, trim: true },
    searchQuery: { type: String, required: true, trim: true },
    location: String,
    hospitalIdentity: Schema.Types.Mixed,
    collectionSnapshot: Schema.Types.Mixed,
    discovery: Schema.Types.Mixed,
    discoveryLeaseUntil: Date,
    analysisStatus: Schema.Types.Mixed,
    isClient: { type: Boolean, required: true, default: false },
    competitorOf: { type: Schema.Types.ObjectId, ref: "Brand" },
    competitorsSuggested: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const BrandModel = model("Brand", brandSchema);
