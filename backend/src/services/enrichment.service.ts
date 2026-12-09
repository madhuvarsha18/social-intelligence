import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { collectComments } from "./comment.service";
import { categorisePendingComplaints } from "./complaint.service";
import { classifyPending } from "./sentiment.service";

interface EnrichBrand {
  _id: Types.ObjectId;
  name: string;
}

/**
 * Adds comments, sentiment and complaint themes to a brand's collected posts.
 * These are extras: a failure is logged and reported, never allowed to lose the mentions.
 */
export async function enrichBrand(brand: EnrichBrand, postsPerPlatform: number): Promise<boolean> {
  try {
    await collectComments(brand._id, postsPerPlatform);
    await classifyPending(brand._id);
    await categorisePendingComplaints(brand._id, brand.name);
    return true;
  } catch (error) {
    logger.error({ err: error, brandId: brand._id }, "comments or sentiment failed");
    return false;
  }
}
