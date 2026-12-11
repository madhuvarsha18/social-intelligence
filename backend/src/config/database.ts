import mongoose from "mongoose";
import { logger } from "./logger";

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(uri: string): Promise<void> {
  if (isDatabaseConnected()) return;

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    }).catch((error) => {
      connectionPromise = null;
      throw error;
    });
  }

  await connectionPromise;
  logger.info("database connected");
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState ===
    mongoose.ConnectionStates.connected;
}