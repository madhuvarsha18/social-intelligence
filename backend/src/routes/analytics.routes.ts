import { Router } from "express";
import { getAnalysisById, postAnalysis } from "../controllers/analytics.controller";

export const analyticsRouter = Router();

analyticsRouter.post("/", postAnalysis);
analyticsRouter.get("/:brandId", getAnalysisById);
