import express from "express";
import { isDatabaseConnected } from "./config/database";
import { errorHandler } from "./middleware/error-handler";
import { requestLogger } from "./middleware/request-logger";
import { analyticsRouter } from "./routes/analytics.routes";
import { brandRouter } from "./routes/brand.routes";

export function createApp() {
  const app = express();
  app.use(requestLogger);
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    const isHealthy = isDatabaseConnected();
    res.status(isHealthy ? 200 : 503).json({ status: isHealthy ? "ok" : "degraded" });
  });
  app.use("/api/brands", brandRouter);
  app.use("/api/analyses", analyticsRouter);

  app.use(errorHandler);
  return app;
}
