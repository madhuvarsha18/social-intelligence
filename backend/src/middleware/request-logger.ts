import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../config/logger";

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const requestId = randomUUID();
  const startedAt = process.hrtime.bigint();
  const context = { requestId, method: req.method, path: req.originalUrl };
  res.setHeader("x-request-id", requestId);
  logger.info(context, "request started");

  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
    logger[level]({ ...context, statusCode: res.statusCode, durationMs }, "request completed");
  });

  next();
}
