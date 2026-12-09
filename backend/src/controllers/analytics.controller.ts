import type { Request, Response } from "express";
import { getAnalysis, runAnalysis } from "../services/analysis.service";
import { addCompetitor, removeCompetitor } from "../services/competitor.service";
import { analysisRequestSchema, brandParamsSchema, competitorBodySchema, competitorParamsSchema } from "./request.schemas";

export async function postAnalysis(req: Request, res: Response): Promise<void> {
  const { name, location, isClient } = analysisRequestSchema.parse(req.body);
  const searchQuery = location ? `${name} ${location}` : name;
  res.json(await runAnalysis({ name, searchQuery, isClient }));
}

export async function getAnalysisById(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  res.json(await getAnalysis(brandId));
}

export async function postCompetitor(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  const { name, location } = competitorBodySchema.parse(req.body);
  await addCompetitor(brandId, name, location);
  res.json(await getAnalysis(brandId));
}

export async function deleteCompetitor(req: Request, res: Response): Promise<void> {
  const { brandId, competitorId } = competitorParamsSchema.parse(req.params);
  await removeCompetitor(brandId, competitorId);
  res.json(await getAnalysis(brandId));
}
