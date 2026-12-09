import { NEWS_LABELS, NEWS_IDS, type NewsCategory } from "../models/NewsItem";

export interface NewsRow {
  title: string;
  url: string;
  publisher: string;
  snippet: string;
  publishedAt?: Date | null;
  category?: NewsCategory;
}

/** Newest first with undated articles last, plus how many articles fall in each category. */
export function summariseNews(rows: NewsRow[]) {
  const items = rows
    .filter((row) => row.category && row.category !== "unrelated")
    .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
    .map((row) => ({ ...row, publishedAt: row.publishedAt ?? null, categoryLabel: NEWS_LABELS[row.category!] }));
  const categories = NEWS_IDS.filter((id) => id !== "unrelated")
    .map((id) => ({ id, label: NEWS_LABELS[id], count: items.filter((item) => item.category === id).length }))
    .filter((category) => category.count > 0)
    .sort((a, b) => b.count - a.count);
  return { items, categories };
}
