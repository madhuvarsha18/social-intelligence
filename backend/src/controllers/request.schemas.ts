import { z } from "zod";

export const brandParamsSchema = z.object({
  brandId: z.string().regex(/^[a-f0-9]{24}$/i, "brandId must be a 24-character id"),
});

export const analysisRequestSchema = z.object({
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().min(1).max(80).optional(),
  isClient: z.boolean().default(false),
});

export const competitorParamsSchema = brandParamsSchema.extend({
  competitorId: z.string().regex(/^[a-f0-9]{24}$/i, "competitorId must be a 24-character id"),
});

export const competitorBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().min(1).max(80).optional(),
});
