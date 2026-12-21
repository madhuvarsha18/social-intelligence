import type { Request, Response } from "express";
import { z } from "zod";
import { createBrand, listBrands } from "../services/brand.service";
import { collectMentions, listMentions } from "../services/mention.service";
import { brandParamsSchema } from "./request.schemas";
import { withProviderBudget } from "../services/provider-budget";
import { getBrand } from "../services/brand.service";
import { findPostsForReview } from "../repositories/post.repository";
import { CLASSIFIER_VERSION } from "../services/relevance.service";
import { redactText } from "../services/processing.service";

const createBrandSchema = z.object({
  name: z.string().trim().min(1).max(100),
  searchQuery: z.string().trim().min(1).max(200).optional(),
  isClient: z.boolean().default(false),
});

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export async function postBrand(req: Request, res: Response): Promise<void> {
  const input = createBrandSchema.parse(req.body);
  const brand = await createBrand({ ...input, searchQuery: input.searchQuery ?? input.name });
  res.status(201).json(brand);
}

export async function getBrands(_req: Request, res: Response): Promise<void> {
  res.json(await listBrands());
}

export async function postCollect(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  res.json(await withProviderBudget(() => collectMentions(brandId)));
}

export async function getMentions(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  const { limit } = listQuerySchema.parse(req.query);
  res.json(await listMentions(brandId, limit));
}

const reviewQuerySchema = z.object({
  platform: z.enum(["instagram", "twitter"]),
  status: z.enum(["pending", "rejected"]).default("pending"),
  before: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
});

export async function getMentionReview(req: Request, res: Response) {
  const { brandId } = brandParamsSchema.parse(req.params);
  const { platform, status, before } = reviewQuerySchema.parse(req.query);
  await getBrand(brandId);
  const rows = await findPostsForReview(brandId, platform, status, before);
  res.json({
    items: rows.slice(0, 25).map(({ _id, title, text, url, postedAt, relevance }) => ({
      id: _id, text: redactText(title || text), url, postedAt,
      reason: relevance?.classifierVersion === CLASSIFIER_VERSION ? relevance.reason : "Awaiting current relevance checks",
    })),
    next: rows.length > 25 ? String(rows[24]._id) : undefined,
  });
}
