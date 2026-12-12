import { ENDPOINTS } from '../../../constants';
import { api } from '../../../services/api';

export const meetingApi = {
  list: (params = {}) => api.get(ENDPOINTS.MEETINGS.BASE, { params }),
  create: (payload) => api.post(ENDPOINTS.MEETINGS.BASE, payload),
  getById: (meetingId) => api.get(ENDPOINTS.MEETINGS.BY_ID(meetingId)),
  join: (meetingId) => api.post(ENDPOINTS.MEETINGS.JOIN(meetingId)),
  leave: (meetingId) => api.post(ENDPOINTS.MEETINGS.LEAVE(meetingId)),
  end: (meetingId) => api.post(ENDPOINTS.MEETINGS.END(meetingId)),
  getToken: (meetingId) => api.post(ENDPOINTS.MEETINGS.TOKEN(meetingId)),
};
