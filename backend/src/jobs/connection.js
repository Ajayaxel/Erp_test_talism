import IORedis from 'ioredis';
import { env } from '../config/index.js';
import { isRedisReady } from '../database/index.js';
import { logger } from '../utils/logger.js';

export const isQueueEnabled = () => Boolean(env.redisUrl && isRedisReady());

export const createBullConnection = (label = 'bullmq') => {
  if (!env.redisUrl) return null;

  const client = new IORedis(env.redisUrl, {
    family: 0,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy: (times) => Math.min(times * 250, 2000),
  });

  client.on('error', (err) => {
    logger.warn('BullMQ Redis connection warning', { label, error: err.message });
  });

  return client;
};
