import type { Request, Response } from "express";
import { z } from "zod";
import { getSettings, updateSettings } from "../services/settings.service";

const keyValue = z.string().trim().min(8).max(300).regex(/^\S+$/, "API keys cannot contain spaces").nullable();

const updateSchema = z.object({
  aiEnabled: z.boolean().optional(),
  keys: z.object({ openrouter: keyValue.optional(), openhandle: keyValue.optional(), monid: keyValue.optional() }).strict().optional(),
}).strict();

export async function getSettingsHandler(_req: Request, res: Response): Promise<void> {
  res.json(await getSettings());
}

export async function putSettingsHandler(req: Request, res: Response): Promise<void> {
  res.json(await updateSettings(updateSchema.parse(req.body)));
}
