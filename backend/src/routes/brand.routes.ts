import { Router } from "express";
import { getBrands, getMentionReview, getMentions, postBrand, postCollect } from "../controllers/brand.controller";
import { dailyRateLimit } from "../middleware/rate-limit";

export const brandRouter = Router();

brandRouter.get("/", getBrands);
brandRouter.post("/", postBrand);
brandRouter.post("/:brandId/collect", dailyRateLimit("analysis", 10), postCollect);
brandRouter.get("/:brandId/mentions", getMentions);
brandRouter.get("/:brandId/mentions/review", getMentionReview);
