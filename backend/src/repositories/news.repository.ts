import type { Types } from "mongoose";
import { NewsItemModel, type NewNewsItem, type NewsCategory } from "../models/NewsItem";

/** Adds unseen articles; a known article keeps its category so it is never labelled twice. */
export async function upsertNews(items: NewNewsItem[]) {
  if (items.length === 0) {
    return;
  }
  await NewsItemModel.bulkWrite(
    items.map((item) => ({
      updateOne: { filter: { brandId: item.brandId, url: item.url }, update: { $setOnInsert: item }, upsert: true },
    })),
  );
}

export function findUncategorisedNews(brandId: Types.ObjectId, limit: number) {
  return NewsItemModel.find({ brandId, category: { $exists: false } }).limit(limit).select("title snippet").lean();
}

export async function setNewsCategories(updates: { id: Types.ObjectId; category: NewsCategory }[]) {
  if (updates.length === 0) {
    return;
  }
  await NewsItemModel.bulkWrite(
    updates.map(({ id, category }) => ({ updateOne: { filter: { _id: id }, update: { $set: { category } } } })),
  );
}

export function findRelatedNews(brandId: Types.ObjectId, limit: number) {
  return NewsItemModel.find({ brandId, category: { $exists: true, $ne: "unrelated" } })
    .sort({ publishedAt: -1 })
    .limit(limit)
    .select("title url publisher snippet publishedAt category")
    .lean();
}

export async function deleteNewsByBrand(brandId: Types.ObjectId) {
  await NewsItemModel.deleteMany({ brandId });
}
