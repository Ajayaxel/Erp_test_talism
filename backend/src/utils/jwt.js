import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/index.js';

export const signAuthToken = (payload) =>
  jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

export const verifyAuthToken = (token) => jwt.verify(token, env.jwtSecret);

export const signRefreshToken = (payload) =>
  jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );

export const verifyRefreshToken = (token) => jwt.verify(token, env.jwtRefreshSecret);

export const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');
