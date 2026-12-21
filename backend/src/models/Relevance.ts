import { Schema } from "mongoose";
import { CLASSIFIER_VERSION, type Relevance } from "../services/relevance.service";

export const relevanceSchema = new Schema<Relevance>({
  relevanceStatus: { type: String, required: true, enum: ["relevant", "irrelevant", "uncertain"] },
  matchedEntityId: String,
  matchedHospitalUnitId: String,
  certainty: { type: String, required: true, enum: ["strong", "limited"] },
  reason: { type: String, required: true },
  matchedSignals: [String],
  historicalReference: String,
  classifierVersion: { type: String, required: true },
  fingerprint: { type: String, required: true },
  decidedAt: { type: Date, required: true },
  method: { type: String, required: true, enum: ["deterministic", "contextual", "deferred"] },
}, { _id: false });

export const accepted = {
  "relevance.relevanceStatus": "relevant",
  "relevance.classifierVersion": CLASSIFIER_VERSION,
} as const;

