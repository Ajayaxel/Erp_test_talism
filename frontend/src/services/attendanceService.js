import { api } from './api';
import { ENDPOINTS } from '../constants';

export const attendanceService = {
  getMyToday: () => api.get(ENDPOINTS.ATTENDANCE.TODAY),
  checkIn: (notes = '') => api.post(ENDPOINTS.ATTENDANCE.CHECK_IN, { notes }),
  checkOut: (notes = '') => api.post(ENDPOINTS.ATTENDANCE.CHECK_OUT, { notes }),
  getMyMonthly: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.MY_MONTHLY, { params }),

  getDaily: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.DAILY, { params }),
  getMonthlyOverview: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.MONTHLY, { params }),
  getLateArrivals: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.LATE, { params }),
  getReports: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.REPORTS, { params }),

  createLeave: (payload) => api.post(ENDPOINTS.ATTENDANCE.LEAVES, payload),
  getMyLeaves: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.MY_LEAVES, { params }),
  cancelMyLeave: (id) => api.patch(ENDPOINTS.ATTENDANCE.CANCEL_LEAVE(id)),
  getAllLeaves: (params = {}) => api.get(ENDPOINTS.ATTENDANCE.LEAVES, { params }),
  reviewLeave: (id, payload) => api.patch(ENDPOINTS.ATTENDANCE.REVIEW_LEAVE(id), payload),
};
