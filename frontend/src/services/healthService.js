import { api } from './api';
import { ENDPOINTS } from '../constants';

export const healthService = {
  check: () => api.get(ENDPOINTS.HEALTH),
};
