import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { logger } from "../config/logger";
import { AppError } from "../utils/app-error";

export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ZodError) {
    res.status(400).json({ error: "Invalid request", details: error.issues });
    return;
  }
  if (error instanceof AppError) {
    logger.warn({ err: error, path: req.originalUrl }, error.message);
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  logger.error({ err: error, path: req.originalUrl }, "unhandled error");
  res.status(500).json({ error: "Internal server error" });
}
