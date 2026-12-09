import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  MONID_API_KEY: z.string().min(1, "MONID_API_KEY is missing in backend/.env"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/social_intelligence"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const env = envSchema.parse(process.env);
