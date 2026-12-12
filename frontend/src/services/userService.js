import { api } from './api';
import { ENDPOINTS } from '../constants';

export const userService = {
  list: (params = {}) => api.get(ENDPOINTS.USERS.BASE, { params }),
  getById: (id) => api.get(ENDPOINTS.USERS.BY_ID(id)),
  create: (payload) => api.post(ENDPOINTS.USERS.BASE, payload),
  bulkImport: (users) => api.post(ENDPOINTS.USERS.BULK_IMPORT, { users }),
  update: (id, payload) => api.put(ENDPOINTS.USERS.BY_ID(id), payload),
  updateStatus: (id, status) => api.patch(ENDPOINTS.USERS.STATUS(id), { status }),
  resetPassword: (id) => api.post(ENDPOINTS.USERS.RESET_PASSWORD(id)),
  remove: (id) => api.delete(ENDPOINTS.USERS.BY_ID(id)),
};
