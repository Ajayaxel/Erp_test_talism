import { api } from './api';
import { ENDPOINTS } from '../constants';

export const reportService = {
  getOverview: (params = {}) => api.get(ENDPOINTS.REPORTS.OVERVIEW, { params }),
  exportReport: (payload) => api.post(ENDPOINTS.REPORTS.EXPORT, payload),
};
