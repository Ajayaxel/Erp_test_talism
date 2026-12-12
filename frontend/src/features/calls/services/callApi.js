import { ENDPOINTS } from '../../../constants';
import { api } from '../../../services/api';

export const callApi = {
  getDirectory: (params = {}) => api.get(ENDPOINTS.CALLS.DIRECTORY, { params }),
  initiate: (payload) => api.post(ENDPOINTS.CALLS.INITIATE, payload),
  accept: (callId) => api.post(ENDPOINTS.CALLS.ACCEPT(callId)),
  reject: (callId, reason) => api.post(ENDPOINTS.CALLS.REJECT(callId), { reason }),
  end: (callId, reason) => api.post(ENDPOINTS.CALLS.END(callId), { reason }),
  getToken: (callId) => api.post(ENDPOINTS.CALLS.TOKEN(callId)),
  getHistory: (params = {}) => api.get(ENDPOINTS.CALLS.HISTORY, { params }),
  getMissed: (params = {}) => api.get(ENDPOINTS.CALLS.MISSED, { params }),
  getById: (callId) => api.get(ENDPOINTS.CALLS.BY_ID(callId)),
};
