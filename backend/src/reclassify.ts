import "dotenv/config";
import { parseArgs } from "node:util";
import mongoose from "mongoose";
import { BrandModel } from "./models/Brand";
import { resolveHospital } from "./services/hospital.identity";
import { reclassifyBrand } from "./services/reclassification.service";

async function main() {
  const { values } = parseArgs({ options: {
    brand: { type: "string" }, limit: { type: "string", default: "500" },
    apply: { type: "boolean" }, "dry-run": { type: "boolean" }, "use-ai": { type: "boolean" },
    "allow-remote": { type: "boolean" }, "retry-deferred": { type: "boolean" },
  } });
  if (!values.brand || !/^[\da-f]{24}$/i.test(values.brand)) throw Error("Specify one saved analysis with --brand <24-character id>.");
  if (values.apply && values["dry-run"]) throw Error("Choose --apply or --dry-run.");
  const limit = Number(values.limit);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 5000) throw Error("--limit must be between 1 and 5000 records per collection.");
  const uri = process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/social_intelligence";
  const local = /^mongodb:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i.test(uri);
  if (!local && !values["allow-remote"]) throw Error("Use local MongoDB, or explicitly pass --allow-remote after checking the configured destination.");
  try {
    await mongoose.connect(uri, { autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000 });
    await (await import("./services/settings.service.js")).refreshSettings(true);
    const client = values["use-ai"] ? (await import("./services/llm.instance.js")).llmClient ?? undefined : undefined;
    if (values["use-ai"] && !client) throw Error("OpenRouter must be configured for --use-ai.");
    const brand = await BrandModel.findById(values.brand).lean();
    if (!brand) throw Error("Saved analysis not found.");
    const report = await reclassifyBrand(brand._id, resolveHospital(brand), {
      limit, apply: Boolean(values.apply), client, retryDeferred: Boolean(values["retry-deferred"]),
    });
    console.log(JSON.stringify({ brandId: values.brand, mode: values.apply ? "apply" : "dry-run", ai: Boolean(client), ...report }, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error && /^(Specify|Choose|--limit|Use local|OpenRouter must|Saved analysis)/.test(error.message)
    ? error.message : "Reclassification failed. Check database connectivity and review configuration.";
  console.error(message);
  process.exitCode = 1;
});

