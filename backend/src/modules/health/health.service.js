import mongoose from 'mongoose';
import { DB_CONNECTION_STATES } from '../../constants/index.js';
import { isRedisReady } from '../../database/index.js';
import { isQueueEnabled } from '../../jobs/index.js';

export const getSystemHealth = () => {
  const readyState = mongoose.connection.readyState;

  return {
    status: readyState === 1 ? 'ok' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    database: {
      state: DB_CONNECTION_STATES[readyState] || 'unknown',
      name: mongoose.connection.name || null,
    },
    redis: {
      state: isRedisReady() ? 'connected' : 'unavailable',
    },
    queues: {
      state: isQueueEnabled() ? 'bullmq-active' : 'fallback',
    },
  };
};
