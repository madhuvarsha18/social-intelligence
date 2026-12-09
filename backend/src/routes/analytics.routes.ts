import { Router } from "express";
import { deleteCompetitor, getAnalysisById, postAnalysis, postCompetitor } from "../controllers/analytics.controller";

export const analyticsRouter = Router();

analyticsRouter.post("/", postAnalysis);
analyticsRouter.get("/:brandId", getAnalysisById);
analyticsRouter.post("/:brandId/competitors", postCompetitor);
analyticsRouter.delete("/:brandId/competitors/:competitorId", deleteCompetitor);
