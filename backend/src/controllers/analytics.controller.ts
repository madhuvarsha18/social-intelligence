import type { Request, Response } from "express";
import { getAnalysis, runAnalysis } from "../services/analysis.service";
import { addCompetitor, refreshCompetitorSample, removeCompetitor } from "../services/competitor.service";
import { getBrand } from "../services/brand.service";
import { refreshDiscovery } from "../services/competitor.registry";
import { withProviderBudget } from "../services/provider-budget";
import { analysisRequestSchema, brandParamsSchema, competitorBodySchema, competitorParamsSchema } from "./request.schemas";

export async function postAnalysis(req: Request, res: Response): Promise<void> {
  const { name, location, isClient } = analysisRequestSchema.parse(req.body);
  const searchQuery = location ? `${name} ${location}` : name;
  res.json(await withProviderBudget(() => runAnalysis({ name, searchQuery, location, isClient })));
}

export async function getAnalysisById(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  res.json(await getAnalysis(brandId));
}

export async function postCompetitor(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  const { name, location } = competitorBodySchema.parse(req.body);
  await withProviderBudget(() => addCompetitor(brandId, name, location));
  res.json(await getAnalysis(brandId));
}

export async function deleteCompetitor(req: Request, res: Response): Promise<void> {
  const { brandId, competitorId } = competitorParamsSchema.parse(req.params);
  await removeCompetitor(brandId, competitorId);
  res.json(await getAnalysis(brandId));
}

export async function postCompetitorDiscovery(req: Request, res: Response): Promise<void> {
  const { brandId } = brandParamsSchema.parse(req.params);
  const brand = await getBrand(brandId);
  const complete = await withProviderBudget(() => refreshDiscovery(brand, true));
  res.json({ ...(await getAnalysis(brandId)), isCompetitorsComplete: complete });
}

export async function postCompetitorCollection(req: Request, res: Response): Promise<void> {
  const { brandId, competitorId } = competitorParamsSchema.parse(req.params);
  const complete = await withProviderBudget(() => refreshCompetitorSample(brandId, competitorId));
  res.json({ ...(await getAnalysis(brandId)), isCompetitorsComplete: complete });
}
