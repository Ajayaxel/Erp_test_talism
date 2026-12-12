import { createClient } from 'redis';
import { env } from '../config/index.js';
import { logger } from '../utils/logger.js';

let redisClient = null;
let redisReady = false;

export const getRedisClient = () => (redisReady ? redisClient : null);

export const isRedisReady = () => Boolean(redisReady && redisClient?.isOpen);

export const connectRedis = async () => {
  if (!env.redisUrl) {
    logger.info('REDIS_URL not configured; running without Redis cache');
    return null;
  }

  try {
    const client = createClient({
      url: env.redisUrl,
      socket: {
        connectTimeout: 3000,
        reconnectStrategy: (retries) => {
          if (retries > 5) return false;
          return Math.min(retries * 200, 1500);
        },
      },
    });

    client.on('ready', () => {
      redisReady = true;
      logger.info('Redis connected');
    });

    client.on('error', (err) => {
      redisReady = false;
      logger.warn('Redis client warning', { error: err.message });
    });

    client.on('end', () => {
      redisReady = false;
    });

    await client.connect();
    redisClient = client;
    redisReady = client.isOpen;
    return client;
  } catch (err) {
    redisReady = false;
    redisClient = null;
    logger.warn('Redis unavailable; continuing with MongoDB fallback', { error: err.message });
    return null;
  }
};

export const createRedisPubSubClients = async () => {
  const base = getRedisClient();
  if (!base) return null;

  try {
    const pubClient = base.duplicate();
    const subClient = base.duplicate();
    await Promise.all([pubClient.connect(), subClient.connect()]);
    return { pubClient, subClient };
  } catch (err) {
    logger.warn('Failed to initialize Redis pub/sub clients', { error: err.message });
    return null;
  }
};

export const disconnectRedis = async () => {
  if (redisClient?.isOpen) {
    await redisClient.quit();
    redisReady = false;
    logger.info('Redis connection closed gracefully');
  }
};
