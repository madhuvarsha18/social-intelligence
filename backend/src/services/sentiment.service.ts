import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { SENTIMENTS } from "../models/Sentiment";
import { findUnclassifiedComments, setCommentSentiments } from "../repositories/comment.repository";
import { findUnclassifiedPosts, setPostSentiments } from "../repositories/post.repository";
import { countSentiments, findSentimentExamples } from "../repositories/sentiment.repository";
import { labelPending } from "./label.pipeline";
import { llmClient } from "./llm.instance";
import { SENTIMENT_PROMPT } from "./llm.prompts";
import { pickExamples, summariseSentimentCounts } from "./sentiment.summary";

const MAX_ITEMS_PER_RUN = 50;

/** Labels posts and comments that have no sentiment yet; labelled items are never sent again. */
export async function classifyPending(brandId: Types.ObjectId): Promise<boolean> {
  if (!llmClient) {
    logger.warn("OPENROUTER_API_KEY is not set, sentiment skipped");
    return false;
  }
  const [posts, comments] = await Promise.all([
    findUnclassifiedPosts(brandId, MAX_ITEMS_PER_RUN),
    findUnclassifiedComments(brandId, MAX_ITEMS_PER_RUN),
  ]);
  const base = { client: llmClient, system: SENTIMENT_PROMPT, allowed: SENTIMENTS };
  const labelled =
    (await labelPending({
      ...base,
      items: posts.map((post) => ({ _id: post._id, text: `${post.title}. ${post.text}`, fingerprint: post.relevance?.fingerprint })),
      save: (updates) => setPostSentiments(updates.map(({ id, label, fingerprint }) => ({ id, sentiment: label, fingerprint }))),
    })) +
    (await labelPending({
      ...base,
      items: comments.map(({ _id, text, relevance }) => ({ _id, text, fingerprint: relevance.fingerprint })),
      save: (updates) => setCommentSentiments(updates.map(({ id, label, fingerprint }) => ({ id, sentiment: label, fingerprint }))),
    }));
  logger.info({ brandId, labelled, queued: posts.length + comments.length }, "sentiment classified");
  return labelled === posts.length + comments.length && posts.length < MAX_ITEMS_PER_RUN && comments.length < MAX_ITEMS_PER_RUN;
}

export async function getSentimentSummary(brandId: Types.ObjectId) {
  const [rows, positive, negative] = await Promise.all([
    countSentiments(brandId),
    findSentimentExamples(brandId, "positive"),
    findSentimentExamples(brandId, "negative"),
  ]);
  return {
    ...summariseSentimentCounts(rows),
    positiveExamples: pickExamples(positive),
    negativeExamples: pickExamples(negative),
  };
}
