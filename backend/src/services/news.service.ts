import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { NEWS_IDS } from "../models/NewsItem";
import { findRelatedNews, findUncategorisedNews, setNewsCategories, storedNews, upsertNews } from "../repositories/news.repository";
import { canonicalUrl, deduplicate } from "./content-key";
import { hospitalQueries, resolveHospital, type IdentityInput } from "./hospital.identity";
import { labelPending } from "./label.pipeline";
import { llmClient } from "./llm.instance";
import { newsPrompt } from "./llm.prompts";
import { monidClient } from "./monid.instance";
import { searchNews } from "./news.collectors";
import { summariseNews } from "./news.summary";
import { redactText } from "./processing.service";
import { classifyRelevance } from "./relevance.service";

const NEWS_LIMIT = 12;
const MAX_ITEMS_PER_RUN = 24;

export async function refreshNews(brand: IdentityInput & { _id: Types.ObjectId }): Promise<boolean> {
  const hospital = resolveHospital(brand);
  const queries = hospitalQueries(hospital).news;
  const responses = await Promise.allSettled(queries.map((query) => searchNews(monidClient, query)));
  const found = deduplicate(responses.flatMap((response) => response.status === "fulfilled" ? response.value : [])
    .map((item) => ({ ...item, url: canonicalUrl(item.url), title: redactText(item.title), snippet: redactText(item.snippet) }))
    .filter((item) => item.url), (item) => item.url).slice(0, MAX_ITEMS_PER_RUN);
  const previous = new Map((await storedNews(brand._id, found.map(({ url }) => url))).map((item) => [item.contentKey ?? item.url, item.relevance]));
  const relevance = await classifyRelevance(found.map((item) => ({
    input: { platform: "news", title: item.title, text: item.snippet, url: item.url, source: item.publisher, postedAt: item.publishedAt },
    previous: previous.get(item.url),
  })), hospital, llmClient, 1);
  await upsertNews(found.map((item, index) => ({
    item: { ...item, brandId: brand._id, relevance: relevance[index] }, fingerprint: previous.get(item.url)?.fingerprint,
  })));
  const complete = responses.every((response) => response.status === "fulfilled") && relevance.every(({ method }) => method !== "deferred");
  if (!llmClient) return complete;
  try {
    const pending = await findUncategorisedNews(brand._id, MAX_ITEMS_PER_RUN);
    const labelled = await labelPending({
      client: llmClient, system: newsPrompt(hospital.name), allowed: NEWS_IDS,
      items: pending.map((item) => ({ _id: item._id, text: `${item.title}. ${item.snippet}`, fingerprint: item.relevance?.fingerprint })),
      save: (updates) => setNewsCategories(updates.map(({ id, label, fingerprint }) => ({ id, category: label, fingerprint }))),
    });
    logger.info({ brandId: brand._id, found: found.length, labelled }, "hospital news refreshed");
    return complete && labelled === pending.length;
  } catch { return false; }
}

export async function getNewsSummary(brandId: Types.ObjectId) {
  return summariseNews((await findRelatedNews(brandId, NEWS_LIMIT)).map((item) => ({
    ...item, category: item.category === "unrelated" ? "other" : item.category ?? "other",
  })));
}
