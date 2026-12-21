import { model, Schema, type Types } from "mongoose";
import type { HospitalIdentity } from "../services/hospital.identity";

export interface CompetitorRecord {
  targetId: Types.ObjectId;
  key: string;
  name: string;
  location?: string;
  analysisId?: Types.ObjectId;
  hospital?: HospitalIdentity;
  status: "operational" | "unverified" | "closed" | "relocated" | "rebranded" | "removed";
  origin: "discovered" | "manual" | "legacy";
  overlap: string[];
  discoveredAt: Date;
  verifiedAt?: Date;
}

const competitorSchema = new Schema<CompetitorRecord>({
  targetId: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
  key: { type: String, required: true },
  name: { type: String, required: true },
  location: String,
  analysisId: { type: Schema.Types.ObjectId, ref: "Brand" },
  hospital: Schema.Types.Mixed,
  status: { type: String, required: true },
  origin: { type: String, required: true },
  overlap: [String],
  discoveredAt: { type: Date, required: true },
  verifiedAt: Date,
}, { timestamps: true });

competitorSchema.index({ targetId: 1, key: 1 }, { unique: true });
competitorSchema.index({ targetId: 1, analysisId: 1 });
export const CompetitorModel = model("Competitor", competitorSchema);

