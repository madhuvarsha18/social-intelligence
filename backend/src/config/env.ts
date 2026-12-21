import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  MONID_API_KEY: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional()),
  OPENHANDLE_API_KEY: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional()),
  OPENHANDLE_FRESHNESS: z.enum(["live", "24h", "7d", "30d"]).default("24h"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/social_intelligence"),
  OPENROUTER_API_KEY: z.preprocess((value) => (value === "" ? undefined : value), z.string().min(1).optional()),
  OPENROUTER_MODEL: z.string().default("anthropic/claude-haiku-5.5"),
  HOSPITAL_DISCOVERY_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(14),
  HOSPITAL_COMPARE_DAYS: z.coerce.number().int().min(7).max(30).default(30),
  HOSPITAL_COMPARE_MIN_LABELLED: z.coerce.number().int().min(3).max(100).default(15),
  HOSPITAL_COMPARE_MIN_COMPLAINTS: z.coerce.number().int().min(3).max(100).default(8),
  HOSPITAL_COMPARE_MIN_COVERAGE: z.coerce.number().min(0.1).max(1).default(0.5),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const env = envSchema.parse(process.env);
