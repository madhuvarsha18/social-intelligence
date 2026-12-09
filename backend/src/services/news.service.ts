import type { Types } from "mongoose";
import { logger } from "../config/logger";
import { NEWS_IDS } from "../models/NewsItem";
import { findRelatedNews, findUncategorisedNews, setNewsCategories, upsertNews } from "../repositories/news.repository";
import { labelPending } from "./label.pipeline";
import { llmClient } from "./llm.instance";
import { newsPrompt } from "./llm.prompts";
import { monidClient } from "./monid.instance";
import { searchNews } from "./news.collectors";
import { summariseNews } from "./news.summary";
import { redactText } from "./processing.service";

const NEWS_LIMIT = 12;
const MAX_ITEMS_PER_RUN = 40;

interface NewsBrand {
  _id: Types.ObjectId;
  name: string;
  searchQuery: string;
}

/** Finds recent articles and tags each one (launch, partnership, issue…) once. */
export async function refreshNews(brand: NewsBrand): Promise<void> {
  const found = await searchNews(monidClient, brand.searchQuery);
  await upsertNews(
    found.map((item) => ({
      ...item,
      brandId: brand._id,
      title: redactText(item.title),
      snippet: redactText(item.snippet),
    })),
  );
  if (!llmClient) {
    return;
  }
  const pending = await findUncategorisedNews(brand._id, MAX_ITEMS_PER_RUN);
  const labelled = await labelPending({
    client: llmClient,
    system: newsPrompt(brand.name),
    allowed: NEWS_IDS,
    items: pending.map((item) => ({ _id: item._id, text: `${item.title}. ${item.snippet}` })),
    save: (updates) => setNewsCategories(updates.map(({ id, label }) => ({ id, category: label }))),
  });
  logger.info({ brandId: brand._id, found: found.length, labelled }, "news refreshed");
}

export async function getNewsSummary(brandId: Types.ObjectId) {
  return summariseNews(await findRelatedNews(brandId, NEWS_LIMIT));
}
