import { api } from './api';
import { ENDPOINTS } from '../constants';

export const activityLogService = {
  list: (params = {}) => api.get(ENDPOINTS.ACTIVITY_LOGS.BASE, { params }),
};
