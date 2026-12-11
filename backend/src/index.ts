import { createApp } from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";
import { logger } from "./config/logger";

const app = createApp();

if (!process.env.VERCEL) {
  connectDatabase(env.MONGODB_URI)
    .then(() => {
      app.listen(env.PORT, "127.0.0.1", () => {
        logger.info(
          { port: env.PORT },
          "server listening"
        );
      });
    })
    .catch((error) => {
      logger.error(
        { err: error },
        "server failed to start"
      );
      process.exit(1);
    });
}

export default app;