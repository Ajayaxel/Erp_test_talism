import { api } from './api';
import { ENDPOINTS } from '../constants';

export const settingsService = {
  get: () => api.get(ENDPOINTS.SETTINGS.BASE),
  update: (payload) => api.put(ENDPOINTS.SETTINGS.BASE, payload),
};
