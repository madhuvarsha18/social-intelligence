import { model, Schema, type Types } from "mongoose";
import { COMPLAINT_IDS, type ComplaintCategory } from "./Complaint";
import { SENTIMENTS, type Sentiment } from "./Sentiment";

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
  },
  { timestamps: true },
);

socialPostSchema.index({ brandId: 1, platform: 1, externalId: 1 }, { unique: true });
socialPostSchema.index({ brandId: 1, postedAt: -1 });

export const SocialPostModel = model<NewSocialPost>("SocialPost", socialPostSchema);
