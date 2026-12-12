import axios from 'axios';
import { env } from '../config/env';
import { ENDPOINTS } from '../constants';

// Access token kept strictly in memory (never localStorage) to prevent XSS exfiltration.
// Session persistence across page refreshes uses the HttpOnly refresh cookie.
let accessToken = null;
let unauthorizedHandler = null;
let refreshPromise = null;

// Clean up any legacy localStorage token from earlier builds
try {
  localStorage.removeItem('erp_auth_token');
} catch {
  // Ignore storage restrictions
}

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

export const getAccessToken = () => accessToken;

export const setAccessToken = (token) => {
  accessToken = token || null;
};

const refreshClient = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const refreshSession = async () => {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = refreshClient
    .post(ENDPOINTS.AUTH.REFRESH, {})
    .then((res) => {
      const payload = res.data?.data;
      setAccessToken(payload?.accessToken || payload?.token || null);
      return payload;
    })
    .finally(() => {
      // Keep brief cooldown? No — clear immediately after resolving,
      // and AuthContext caches session restoration across StrictMode remounts.
      refreshPromise = null;
    });

  return refreshPromise;
};

export const api = axios.create({
  baseURL: env.apiBaseUrl,
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

const extractErrorMessage = (error) => {
  const fieldError = error.response?.data?.errors?.[0]?.message;
  return (
    fieldError ||
    error.response?.data?.message ||
    error.message ||
    'An unexpected network error occurred'
  );
};

api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const status = error.response?.status;
    const originalRequest = error.config || {};
    const requestUrl = originalRequest.url || '';
    const isAuthBypass =
      requestUrl.includes(ENDPOINTS.AUTH.LOGIN) ||
      requestUrl.includes(ENDPOINTS.AUTH.REFRESH) ||
      requestUrl.includes(ENDPOINTS.AUTH.LOGOUT);

    if (status === 401 && !isAuthBypass && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshed = await refreshSession();
        const nextToken = refreshed?.accessToken || refreshed?.token;
        if (nextToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        setAccessToken(null);
        if (unauthorizedHandler) {
          unauthorizedHandler();
        }
        return Promise.reject(new Error(extractErrorMessage(refreshError)));
      }
    }

    if (status === 401 && !isAuthBypass) {
      setAccessToken(null);
      if (unauthorizedHandler) {
        unauthorizedHandler();
      }
    }

    return Promise.reject(new Error(extractErrorMessage(error)));
  }
);
