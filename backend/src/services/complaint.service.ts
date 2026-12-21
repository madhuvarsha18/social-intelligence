import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { COMPLAINT_IDS } from "../models/Complaint";
import {
  findCategorisedComplaints,
  findUncategorisedNegatives,
  setCommentComplaintCategories,
  setPostComplaintCategories,
} from "../repositories/complaint.repository";
import { summariseComplaints } from "./complaint.summary";
import { labelPending } from "./label.pipeline";
import { llmClient } from "./llm.instance";
import { complaintPrompt } from "./llm.prompts";

const MAX_ITEMS_PER_RUN = 25;
const MAX_ITEMS_SUMMARISED = 500;

/** Sorts negative posts and comments into complaint themes; each item is categorised once. */
export async function categorisePendingComplaints(brandId: Types.ObjectId, brandName: string): Promise<void> {
  if (!llmClient) {
    return;
  }
  const { posts, comments } = await findUncategorisedNegatives(brandId, MAX_ITEMS_PER_RUN);
  const base = { client: llmClient, system: complaintPrompt(brandName), allowed: COMPLAINT_IDS };
  const labelled =
    (await labelPending({
      ...base,
      items: posts.map((post) => ({ _id: post._id, text: `${post.title}. ${post.text}`, fingerprint: post.relevance?.fingerprint })),
      save: (updates) => setPostComplaintCategories(updates.map(({ id, label, fingerprint }) => ({ id, category: label, fingerprint }))),
    })) +
    (await labelPending({
      ...base,
      items: comments.map(({ _id, text, relevance }) => ({ _id, text, fingerprint: relevance.fingerprint })),
      save: (updates) => setCommentComplaintCategories(updates.map(({ id, label, fingerprint }) => ({ id, category: label, fingerprint }))),
    }));
  logger.info({ brandId, labelled }, "complaints categorised");
}

export async function getComplaintSummary(brandId: Types.ObjectId) {
  return summariseComplaints(await findCategorisedComplaints(brandId, MAX_ITEMS_SUMMARISED));
}
