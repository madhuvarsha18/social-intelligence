import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import cors from "cors";
import {
  connectDatabase,
  isDatabaseConnected,
} from "./config/database";
import { env } from "./config/env";
import { errorHandler } from "./middleware/error-handler";
import { requestLogger } from "./middleware/request-logger";
import { analyticsRouter } from "./routes/analytics.routes";
import { brandRouter } from "./routes/brand.routes";
import { settingsRouter } from "./routes/settings.routes";
import { refreshSettings } from "./services/settings.service";

export function createApp() {
  const app = express();

  // CORS configuration
  app.use(
    cors({
      origin:
        process.env.FRONTEND_URL ||
        "http://localhost:5173",
      allowedHeaders: [
        "Content-Type",
        "X-Dashboard-Password",
      ],
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    })
  );

  app.use(requestLogger);
  app.use(express.json({ limit: "100kb" }));

  // Dashboard password authentication
  app.use("/api", (req, res, next) => {
    if (!process.env.VERCEL) {
      next();
      return;
    }

    const expected = process.env.DASHBOARD_PASSWORD;

    if (!expected) {
      res.status(503).json({
        error: "Authentication is not configured",
      });
      return;
    }

    const provided = req.header("X-Dashboard-Password");

    if (!provided) {
      res.status(401).json({
        error: "Authentication required",
      });
      return;
    }

    const hash = (value: string) =>
      createHash("sha256").update(value).digest();

    if (!timingSafeEqual(hash(provided), hash(expected))) {
      res.status(401).json({
        error: "Invalid dashboard password",
      });
      return;
    }

    next();
  });

  // MongoDB connection
  app.use(async (_req, res, next) => {
    try {
      await connectDatabase(env.MONGODB_URI);
      await refreshSettings();
      next();
    } catch {
      res.status(503).json({
        error: "Database unavailable",
      });
    }
  });

  // Health check
  app.get("/health", (_req, res) => {
    const isHealthy = isDatabaseConnected();

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? "ok" : "degraded",
    });
  });

  // API routes
  app.use("/api/settings", settingsRouter);
  app.use("/api/brands", brandRouter);
  app.use("/api/analyses", analyticsRouter);

  // Error handling
  app.use(errorHandler);

  return app;
}

export default createApp();