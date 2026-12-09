import type { Request, Response } from "express";
import { getAnalysis, runAnalysis } from "../services/analysis.service";
import { analysisRequestSchema, brandParamsSchema } from "./request.schemas";

export async function postAnalysis(req: Request, res: Response): Promise<void> {
  const { name, location, isClient } = analysisRequestSchema.parse(req.body);
  const searchQuery = location ? `${name} ${location}` : name;
  res.json(await runAnalysis({ name, searchQuery, isClient }));
}

export async function getAnalysisById(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  res.json(await getAnalysis(brandId));
}
