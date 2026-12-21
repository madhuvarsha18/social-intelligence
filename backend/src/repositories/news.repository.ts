import type { Types } from "mongoose";
import { NewsItemModel, type NewNewsItem, type NewsCategory } from "../models/NewsItem";
import { accepted } from "../models/Relevance";

export function storedNews(brandId: Types.ObjectId, urls: string[]) {
  return NewsItemModel.find({ brandId, $or: [{ url: { $in: urls } }, { contentKey: { $in: urls } }] }).select("url contentKey relevance").lean();
}

export async function upsertNews(items: { item: NewNewsItem; fingerprint?: string }[]) {
  if (!items.length) return;
  await NewsItemModel.bulkWrite(items.map(({ item, fingerprint }) => {
    const { url, brandId, ...data } = item;
    return { updateOne: {
      filter: { brandId, $or: [{ url }, { contentKey: url }] },
      update: {
        $set: { ...data, contentKey: url }, $setOnInsert: { url, brandId },
        ...(!item.publishedAt || fingerprint !== item.relevance?.fingerprint ? { $unset: {
          ...(!item.publishedAt ? { publishedAt: "" } : {}),
          ...(fingerprint !== item.relevance?.fingerprint ? { category: "" } : {}),
        } } : {}),
      },
      upsert: true,
    } };
  }));
}

export function findUncategorisedNews(brandId: Types.ObjectId, limit: number) {
  return NewsItemModel.find({ brandId, ...accepted, category: { $exists: false } })
    .limit(limit).select("title snippet relevance.fingerprint").lean();
}

export async function setNewsCategories(updates: { id: Types.ObjectId; category: NewsCategory; fingerprint?: string }[]) {
  if (!updates.length) return;
  await NewsItemModel.bulkWrite(updates.map(({ id, category, fingerprint }) => ({
    updateOne: { filter: { _id: id, ...accepted, "relevance.fingerprint": fingerprint }, update: { $set: { category } } },
  })));
}

export function findRelatedNews(brandId: Types.ObjectId, limit: number) {
  return NewsItemModel.find({ brandId, ...accepted })
    .sort({ publishedAt: -1 }).limit(limit)
    .select("title url publisher snippet publishedAt category").lean();
}
