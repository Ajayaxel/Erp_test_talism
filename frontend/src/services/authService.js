import { api, refreshSession, setAccessToken } from './api';
import { ENDPOINTS } from '../constants';

export const authService = {
  login: async (credentials) => {
    const res = await api.post(ENDPOINTS.AUTH.LOGIN, credentials);
    setAccessToken(res.data?.accessToken || res.data?.token || null);
    return res;
  },
  refresh: () => refreshSession(),
  logout: async () => {
    try {
      await api.post(ENDPOINTS.AUTH.LOGOUT);
    } finally {
      setAccessToken(null);
    }
  },
  me: () => api.get(ENDPOINTS.AUTH.ME),
  updateProfile: (payload) => api.put(ENDPOINTS.AUTH.PROFILE, payload),
  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append('avatar', file);
    return api.post(ENDPOINTS.AUTH.AVATAR, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  changePassword: async (payload) => {
    const res = await api.post(ENDPOINTS.AUTH.CHANGE_PASSWORD, payload);
    if (res.data?.accessToken || res.data?.token) {
      setAccessToken(res.data.accessToken || res.data.token);
    }
    return res;
  },
};
