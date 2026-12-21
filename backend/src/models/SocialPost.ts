import { model, Schema, type Types } from "mongoose";
import { COMPLAINT_IDS, type ComplaintCategory } from "./Complaint";
import { SENTIMENTS, type Sentiment } from "./Sentiment";
import { relevanceSchema } from "./Relevance";
import type { Relevance } from "../services/relevance.service";

export const PLATFORMS = ["reddit", "youtube", "instagram", "twitter"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** Author names are deliberately not stored: posts may describe someone's health. */
export interface NewSocialPost {
  brandId: Types.ObjectId;
  platform: Platform;
  externalId: string;
  url: string;
  title: string;
  text: string;
  community: string;
  likes: number;
  comments: number;
  views: number;
  postedAt: Date;
  sentiment?: Sentiment;
  complaintCategory?: ComplaintCategory;
  commentsFetchedAt?: Date;
  contentKey?: string;
  officialAccount?: string;
  relevance?: Relevance;
  reportedMetrics?: ("views" | "likes" | "comments")[];
}

const socialPostSchema = new Schema<NewSocialPost>(
  {
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    platform: { type: String, required: true, enum: PLATFORMS },
    externalId: { type: String, required: true },
    url: { type: String, required: true },
    title: { type: String, default: "" },
    text: { type: String, default: "" },
    community: { type: String, default: "" },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    postedAt: { type: Date, required: true },
    sentiment: { type: String, enum: SENTIMENTS },
    complaintCategory: { type: String, enum: COMPLAINT_IDS },
    commentsFetchedAt: { type: Date },
    contentKey: String,
    officialAccount: String,
    relevance: relevanceSchema,
    reportedMetrics: { type: [String], default: undefined },
  },
  { timestamps: true },
);

socialPostSchema.index({ brandId: 1, platform: 1, externalId: 1 }, { unique: true });
socialPostSchema.index({ brandId: 1, postedAt: -1 });
socialPostSchema.index({ brandId: 1, platform: 1, contentKey: 1 }, {
  unique: true, partialFilterExpression: { contentKey: { $type: "string" } },
});

export const SocialPostModel = model<NewSocialPost>("SocialPost", socialPostSchema);
