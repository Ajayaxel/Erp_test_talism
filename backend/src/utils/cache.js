import { getRedisClient } from '../database/redis.js';
import { logger } from './logger.js';

const KEY_PREFIX = 'erp:';

const prefixKey = (key) => `${KEY_PREFIX}${key}`;

export const cache = {
  async get(key) {
    const client = getRedisClient();
    if (!client) return null;

    try {
      const raw = await client.get(prefixKey(key));
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      logger.warn('Redis cache get failed', { key, error: err.message });
      return null;
    }
  },

  async set(key, value, ttlSeconds = 60) {
    const client = getRedisClient();
    if (!client) return false;

    try {
      await client.set(prefixKey(key), JSON.stringify(value), { EX: ttlSeconds });
      return true;
    } catch (err) {
      logger.warn('Redis cache set failed', { key, error: err.message });
      return false;
    }
  },

  async del(...keys) {
    const client = getRedisClient();
    if (!client || keys.length === 0) return;

    try {
      await client.del(keys.map(prefixKey));
    } catch (err) {
      logger.warn('Redis cache del failed', { keys, error: err.message });
    }
  },

  async delByPrefix(prefix) {
    const client = getRedisClient();
    if (!client) return;

    try {
      const pattern = `${prefixKey(prefix)}*`;
      const keys = [];
      for await (const entry of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
        if (Array.isArray(entry)) {
          keys.push(...entry);
        } else if (entry) {
          keys.push(entry);
        }
      }
      if (keys.length > 0) {
        await client.del(keys);
      }
    } catch (err) {
      logger.warn('Redis cache delByPrefix failed', { prefix, error: err.message });
    }
  },
};
