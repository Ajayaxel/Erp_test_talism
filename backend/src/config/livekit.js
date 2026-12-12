import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { HTTP_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { env } from './env.js';

export const isLiveKitConfigured = () =>
  Boolean(env.livekit.apiKey && env.livekit.apiSecret && env.livekit.url);

export const ensureLiveKitConfigured = () => {
  if (!isLiveKitConfigured()) {
    throw new ApiError(
      HTTP_STATUS.SERVICE_UNAVAILABLE || 503,
      'LiveKit server credentials are not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in backend .env.'
    );
  }
};

export const getLiveKitHttpUrl = () => {
  const url = env.livekit.url || '';
  if (url.startsWith('wss://')) return url.replace('wss://', 'https://');
  if (url.startsWith('ws://')) return url.replace('ws://', 'http://');
  return url;
};

let roomServiceInstance = null;

export const getRoomServiceClient = () => {
  if (!isLiveKitConfigured()) return null;
  if (!roomServiceInstance) {
    roomServiceInstance = new RoomServiceClient(
      getLiveKitHttpUrl(),
      env.livekit.apiKey,
      env.livekit.apiSecret
    );
  }
  return roomServiceInstance;
};

export const createLiveKitRoomToken = async ({
  roomName,
  identity,
  name,
  metadata = {},
  canPublish = true,
  canSubscribe = true,
  isHost = false,
  ttl = env.livekit.tokenTtl,
}) => {
  ensureLiveKitConfigured();

  const token = new AccessToken(env.livekit.apiKey, env.livekit.apiSecret, {
    identity: String(identity),
    name: String(name || 'User'),
    metadata: JSON.stringify(metadata),
    ttl,
  });

  token.addGrant({
    roomJoin: true,
    room: roomName,
    canPublish: Boolean(canPublish),
    canSubscribe: Boolean(canSubscribe),
    canPublishData: true,
    roomAdmin: Boolean(isHost),
  });

  const jwt = await token.toJwt();
  return {
    token: jwt,
    url: env.livekit.url,
    roomName,
  };
};

export const cleanupLiveKitRoom = async (roomName) => {
  const client = getRoomServiceClient();
  if (!client || !roomName) return;

  try {
    await client.deleteRoom(roomName);
  } catch (err) {
    logger.warn('LiveKit room cleanup skipped', { roomName, error: err.message });
  }
};

export const removeLiveKitParticipant = async (roomName, identity) => {
  const client = getRoomServiceClient();
  if (!client || !roomName || !identity) return;

  try {
    await client.removeParticipant(roomName, String(identity));
  } catch (err) {
    logger.warn('LiveKit participant removal skipped', {
      roomName,
      identity: String(identity),
      error: err.message,
    });
  }
};
