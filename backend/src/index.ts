import { createApp } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";

async function startServer(): Promise<void> {
  await connectDatabase(env.MONGODB_URI);
  // Localhost only: the API has no authentication yet.
  createApp().listen(env.PORT, "127.0.0.1", (error) => {
    if (error) {
      logger.error({ err: error }, "server failed to listen");
      process.exit(1);
    }
    logger.info({ port: env.PORT }, "server listening");
  });
}

startServer().catch((error) => {
  logger.error({ err: error }, "server failed to start");
  process.exit(1);
});
