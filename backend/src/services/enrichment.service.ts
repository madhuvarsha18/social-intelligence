import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { collectComments } from "./comment.service";
import { categorisePendingComplaints } from "./complaint.service";
import { classifyPending } from "./sentiment.service";
import { resolveHospital, type IdentityInput } from "./hospital.identity";
import type { CollectionSnapshot } from "../models/Brand";

interface EnrichBrand extends IdentityInput {
  _id: Types.ObjectId;
  collectionSnapshot?: CollectionSnapshot;
}

/**
 * Adds comments, sentiment and complaint themes to a brand's collected posts.
 * These are extras: a failure is logged and reported, never allowed to lose the mentions.
 */
export async function enrichBrand(brand: EnrichBrand, postsPerPlatform: number): Promise<boolean> {
  try {
    const commentsComplete = await collectComments(brand._id, resolveHospital(brand), postsPerPlatform, brand.collectionSnapshot?.postIds);
    const sentimentComplete = await classifyPending(brand._id);
    await categorisePendingComplaints(brand._id, brand.name);
    return commentsComplete && sentimentComplete;
  } catch (error) {
    logger.error({ err: error, brandId: brand._id }, "comments or sentiment failed");
    return false;
  }
}
