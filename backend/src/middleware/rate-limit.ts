import mongoose from "mongoose";
import type { RequestHandler } from "express";

export function dailyRateLimit(
  operation: string,
  limit: number
): RequestHandler {
  return async (_req, res, next) => {
    // Only enforce limits in the deployed application
    if (!process.env.VERCEL) {
      next();
      return;
    }

    try {
      const db = mongoose.connection.db;

      if (!db) {
        res.status(503).json({
          error: "Database unavailable",
        });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const key = `${operation}:${today}`;

      const collection = db.collection<{
        _id: string;
        count: number;
      }>("api_usage");

      const result = await collection.findOneAndUpdate(
        { _id: key },
        { $inc: { count: 1 } },
        {
          upsert: true,
          returnDocument: "after",
        }
      );

      if (!result) {
        res.status(503).json({
          error: "Unable to verify API usage",
        });
        return;
      }

      if (result.count > limit) {
        res.status(429).json({
          error: `Daily ${operation} limit reached. Try again tomorrow (UTC).`,
        });
        return;
      }

      next();
    } catch {
      res.status(503).json({
        error: "API usage verification failed",
      });
    }
  };
}