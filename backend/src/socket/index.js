import { createAdapter } from '@socket.io/redis-adapter';
import { Server } from 'socket.io';
import { corsOptions } from '../config/index.js';
import { USER_STATUSES } from '../constants/index.js';
import { createRedisPubSubClients, getRedisClient } from '../database/index.js';
import * as messageService from '../modules/messages/message.service.js';
import { User } from '../modules/users/user.model.js';
import { registerCallSocketHandlers } from '../sockets/call.socket.js';
import { logger, verifyAuthToken } from '../utils/index.js';
import { emitToUser, setIO } from './ioRegistry.js';

const REDIS_ONLINE_KEY = 'erp:online_users';
const onlineSocketsByUser = new Map();

const syncOnlineUsers = async () => {
  const localIds = Array.from(onlineSocketsByUser.keys());
  const redis = getRedisClient();
  if (!redis) return localIds;

  try {
    const members = await redis.sMembers(REDIS_ONLINE_KEY);
    return Array.from(new Set([...localIds, ...members]));
  } catch {
    return localIds;
  }
};

const addOnlineSocket = async (userId, socketId) => {
  const key = String(userId);
  if (!onlineSocketsByUser.has(key)) {
    onlineSocketsByUser.set(key, new Set());
  }
  onlineSocketsByUser.get(key).add(socketId);

  const redis = getRedisClient();
  if (redis) {
    await redis.sAdd(REDIS_ONLINE_KEY, key).catch(() => {});
  }
};

const removeOnlineSocket = async (userId, socketId) => {
  const key = String(userId);
  const sockets = onlineSocketsByUser.get(key);
  if (!sockets) return;

  sockets.delete(socketId);
  if (sockets.size === 0) {
    onlineSocketsByUser.delete(key);
    const redis = getRedisClient();
    if (redis) {
      await redis.sRem(REDIS_ONLINE_KEY, key).catch(() => {});
    }
  }
};

const isUserConnectedLocally = (userId) => {
  const set = onlineSocketsByUser.get(String(userId));
  return Boolean(set && set.size > 0);
};

export const initSocket = async (httpServer) => {
  const io = new Server(httpServer, {
    cors: corsOptions,
  });

  let closing = false;
  let pubSubClients = null;
  pubSubClients = await createRedisPubSubClients();
  if (pubSubClients) {
    io.adapter(createAdapter(pubSubClients.pubClient, pubSubClients.subClient));
    logger.info('Socket.IO Redis adapter enabled');
  }

  setIO(io);

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = verifyAuthToken(token);
      const user = await User.findById(decoded.sub)
        .select('name email role status department')
        .lean();
      if (!user || user.status !== USER_STATUSES.ACTIVE) {
        return next(new Error('Invalid or inactive user'));
      }

      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error(err.name === 'TokenExpiredError' ? 'Token expired' : 'Unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    await addOnlineSocket(userId, socket.id);

    io.emit('presence:update', await syncOnlineUsers());
    logger.info(`Socket connected: ${socket.user.email} (${socket.id})`);

    const handleCallDisconnect = registerCallSocketHandlers(socket, isUserConnectedLocally);

    socket.on('message:send', async (payload, ack) => {
      try {
        const message = await messageService.sendMessage(userId, payload || {});
        emitToUser(payload.recipientId, 'message:new', message);
        emitToUser(userId, 'message:new', message);
        if (typeof ack === 'function') ack({ success: true, data: message });
      } catch (err) {
        if (typeof ack === 'function') {
          ack({ success: false, message: err.message || 'Failed to send message' });
        }
      }
    });

    socket.on('message:typing', ({ recipientId, isTyping } = {}) => {
      if (!recipientId) return;
      emitToUser(recipientId, 'message:typing', {
        senderId: userId,
        isTyping: Boolean(isTyping),
      });
    });

    socket.on('message:read', async ({ peerId } = {}) => {
      if (!peerId) return;
      try {
        const modified = await messageService.markConversationRead(userId, peerId);
        if (modified > 0) {
          emitToUser(peerId, 'message:read', { byUserId: userId });
        }
        emitToUser(userId, 'notification:sync', {});
      } catch {
        // Ignore invalid peerId read events
      }
    });

    socket.on('disconnect', async () => {
      await removeOnlineSocket(userId, socket.id);
      handleCallDisconnect?.();
      if (!closing) {
        io.emit('presence:update', await syncOnlineUsers());
      }
    });
  });

  const closeSocket = async () => {
    closing = true;
    await new Promise((resolve) => io.close(resolve));
    if (pubSubClients) {
      await Promise.allSettled([
        pubSubClients.pubClient.quit(),
        pubSubClients.subClient.quit(),
      ]);
    }
  };

  return { io, closeSocket };
};
