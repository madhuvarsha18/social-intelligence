import { Router } from "express";
import { getSettingsHandler, putSettingsHandler } from "../controllers/settings.controller";

export const settingsRouter = Router();

settingsRouter.get("/", getSettingsHandler);
settingsRouter.put("/", putSettingsHandler);
