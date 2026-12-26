import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let memoryServerInstance: { getUri: () => string; stop: () => Promise<boolean> } | null = null;

export async function connectDatabase(): Promise<string> {
  mongoose.set('strictQuery', true);

  let uri = env.MONGODB_URI;

  if (env.USE_IN_MEMORY_DB && env.NODE_ENV !== 'production') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const server = await MongoMemoryServer.create({
      instance: { dbName: 'roomline' },
    });
    memoryServerInstance = server;
    uri = server.getUri();
    logger.warn('Using in-memory MongoDB server (development/demo mode only)');
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
  });

  logger.info('Connected to MongoDB', {
    db: mongoose.connection.name,
    inMemory: Boolean(memoryServerInstance),
  });

  return uri;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
    memoryServerInstance = null;
  }
}
