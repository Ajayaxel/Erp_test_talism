import { api } from './api';
import { ENDPOINTS } from '../constants';

export const notificationService = {
  list: (params = {}) => api.get(ENDPOINTS.NOTIFICATIONS.BASE, { params }),
  listTeam: (params = {}) => api.get(ENDPOINTS.NOTIFICATIONS.TEAM, { params }),
  getUnreadCount: () => api.get(ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT),
  markRead: (id) => api.patch(ENDPOINTS.NOTIFICATIONS.MARK_READ(id)),
  markAllRead: () => api.patch(ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ),
  remove: (id) => api.delete(ENDPOINTS.NOTIFICATIONS.BY_ID(id)),
  sendAnnouncement: (payload) => api.post(ENDPOINTS.NOTIFICATIONS.ANNOUNCEMENTS, payload),
  syncReminders: () => api.post(ENDPOINTS.NOTIFICATIONS.SYNC_REMINDERS),
};
