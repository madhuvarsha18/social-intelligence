import { model, Schema, type Types } from "mongoose";
import { PLATFORMS, type Platform } from "./SocialPost";
import { COMPLAINT_IDS, type ComplaintCategory } from "./Complaint";
import { SENTIMENTS, type Sentiment } from "./Sentiment";
import { relevanceSchema } from "./Relevance";
import type { Relevance } from "../services/relevance.service";

/** Comment authors are deliberately not stored. */
export interface NewComment {
  brandId: Types.ObjectId;
  postId: Types.ObjectId;
  postUrl: string;
  platform: Platform;
  externalId: string;
  text: string;
  likes: number;
  postedAt: Date;
  sentiment?: Sentiment;
  complaintCategory?: ComplaintCategory;
  relevance?: Relevance;
  parentFingerprint?: string;
}

const commentSchema = new Schema<NewComment>(
  {
    brandId: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    postId: { type: Schema.Types.ObjectId, ref: "SocialPost", required: true },
    postUrl: { type: String, required: true },
    platform: { type: String, required: true, enum: PLATFORMS },
    externalId: { type: String, required: true },
    text: { type: String, required: true },
    likes: { type: Number, default: 0 },
    postedAt: { type: Date, required: true },
    sentiment: { type: String, enum: SENTIMENTS },
    complaintCategory: { type: String, enum: COMPLAINT_IDS },
    relevance: relevanceSchema,
    parentFingerprint: String,
  },
  { timestamps: true },
);

commentSchema.index({ postId: 1, externalId: 1 }, { unique: true });
commentSchema.index({ brandId: 1, sentiment: 1 });

export const CommentModel = model<NewComment>("Comment", commentSchema);
