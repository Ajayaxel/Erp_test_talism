import { api } from './api';
import { ENDPOINTS } from '../constants';

export const dashboardService = {
  getAdminOverview: () => api.get(ENDPOINTS.DASHBOARD.ADMIN),
  getUserOverview: () => api.get(ENDPOINTS.DASHBOARD.USER),
};
