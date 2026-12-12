import http from 'http';
import { createApp } from './app.js';
import { env } from './config/index.js';
import {
  connectDB,
  connectRedis,
  disconnectDB,
  disconnectRedis,
  ensureBootstrapAdmin,
} from './database/index.js';
import { closeBackgroundJobs, initBackgroundJobs } from './jobs/index.js';
import { initSocket } from './socket/index.js';
import { logger } from './utils/index.js';

let server;
let closeSocketHandle;
let isShuttingDown = false;

const startServer = async () => {
  try {
    await connectDB();
    await connectRedis();
    await ensureBootstrapAdmin();

    const app = createApp();
    server = http.createServer(app);
    const socketHandle = await initSocket(server);
    closeSocketHandle = socketHandle.closeSocket;
    await initBackgroundJobs();

    server.listen(env.port, () => {
      logger.info(`Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.warn(`Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 3000);
  forceTimer.unref();

  try {
    if (closeSocketHandle) {
      await closeSocketHandle();
    }

    await closeBackgroundJobs();

    if (server && server.listening) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }

    await disconnectRedis();
    await disconnectDB();
    clearTimeout(forceTimer);
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown', { error: error.message });
    process.exit(1);
  }
};

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

startServer();
