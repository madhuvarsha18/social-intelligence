import { Router } from "express";
import { getBrands, getMentions, postBrand, postCollect } from "../controllers/brand.controller";

export const brandRouter = Router();

brandRouter.get("/", getBrands);
brandRouter.post("/", postBrand);
brandRouter.post("/:brandId/collect", postCollect);
brandRouter.get("/:brandId/mentions", getMentions);
