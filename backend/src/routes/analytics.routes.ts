import { Router } from "express";
import {
  deleteCompetitor,
  getAnalysisById,
  postAnalysis,
  postCompetitor,
  postCompetitorCollection,
  postCompetitorDiscovery,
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

analyticsRouter.post("/:brandId/competitors/refresh", dailyRateLimit("competitor", 10), postCompetitorDiscovery);
analyticsRouter.post("/:brandId/competitors/:competitorId/collect", dailyRateLimit("competitor", 10), postCompetitorCollection);

analyticsRouter.delete(
  "/:brandId/competitors/:competitorId",
  deleteCompetitor
);
