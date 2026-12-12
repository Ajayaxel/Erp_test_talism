import { env } from '../config/index.js';

export const REFRESH_COOKIE_NAME = 'erp_refresh_token';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Parse Cookie header string into a key-value map.
 * @param {string} [cookieHeader]
 */
export const parseCookies = (cookieHeader = '') => {
  if (!cookieHeader) return {};

  return cookieHeader.split(';').reduce((acc, part) => {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) return acc;
    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) return acc;
    try {
      acc[key] = decodeURIComponent(rawValue);
    } catch {
      acc[key] = rawValue;
    }
    return acc;
  }, {});
};

export const getRefreshCookieOptions = () => {
  const isProd = env.nodeEnv === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: '/api',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
  };
};
