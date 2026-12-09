import type { Request, Response } from "express";
import { z } from "zod";
import { createBrand, listBrands } from "../services/brand.service";
import { collectMentions, listMentions } from "../services/mention.service";
import { brandParamsSchema } from "./request.schemas";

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
  res.json(await collectMentions(brandId));
}

export async function getMentions(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  const { limit } = listQuerySchema.parse(req.query);
  res.json(await listMentions(brandId, limit));
}
