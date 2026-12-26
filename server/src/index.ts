import http from 'node:http';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { createSocketServer } from './socket/index.js';
import { seedIfEmpty } from './scripts/seed.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDatabase();

  if (env.SEED_ON_EMPTY) {
    await seedIfEmpty();
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = createSocketServer(httpServer);

  app.set('io', io);

  httpServer.listen(env.PORT, () => {
    logger.info('Roomline server listening', {
      port: env.PORT,
      env: env.NODE_ENV,
      allowedOrigins: env.allowedOrigins,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    io.close();
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error('Fatal startup error', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
