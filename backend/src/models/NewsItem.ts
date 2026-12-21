import { model, Schema, type Types } from "mongoose";
import { relevanceSchema } from "./Relevance";
import type { Relevance } from "../services/relevance.service";

export const NEWS_IDS = ["launch", "partnership", "expansion", "recognition", "event", "issue", "other", "unrelated"] as const;
export type NewsCategory = (typeof NEWS_IDS)[number];

export const NEWS_LABELS: Record<NewsCategory, string> = {
  launch: "Launch",
  partnership: "Partnership",
  expansion: "Expansion",
  recognition: "Recognition",
  event: "Event",
  issue: "Issue",
  other: "Other",
  unrelated: "Unrelated",
};

export interface NewNewsItem {
  brandId: Types.ObjectId;
  url: string;
  title: string;
  publisher: string;
  snippet: string;
  publishedAt?: Date;
  category?: NewsCategory;
  relevance?: Relevance;
  contentKey?: string;
}

const newsSchema = new Schema<NewNewsItem>(
  {
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    url: { type: String, required: true },
    title: { type: String, required: true },
    publisher: { type: String, default: "" },
    snippet: { type: String, default: "" },
    publishedAt: { type: Date },
    category: { type: String, enum: NEWS_IDS },
    relevance: relevanceSchema,
    contentKey: String,
  },
  { timestamps: true },
);

newsSchema.index({ brandId: 1, url: 1 }, { unique: true });
newsSchema.index({ brandId: 1, contentKey: 1 }, { unique: true, partialFilterExpression: { contentKey: { $type: "string" } } });

export const NewsItemModel = model<NewNewsItem>("NewsItem", newsSchema);
