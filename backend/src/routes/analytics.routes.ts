import { Router } from "express";
import {
  deleteCompetitor,
  getAnalysisById,
  postAnalysis,
  postCompetitor,
} from "../controllers/analytics.controller";
import { dailyRateLimit } from "../middleware/rate-limit";

export const analyticsRouter = Router();

analyticsRouter.post(
  "/",
  dailyRateLimit("analysis", 10),
  postAnalysis
);

analyticsRouter.get(
  "/:brandId",
  getAnalysisById
);

analyticsRouter.post(
  "/:brandId/competitors",
  dailyRateLimit("competitor", 10),
  postCompetitor
);

analyticsRouter.delete(
  "/:brandId/competitors/:competitorId",
  deleteCompetitor
);