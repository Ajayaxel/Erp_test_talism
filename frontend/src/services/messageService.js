import { api } from './api';
import { ENDPOINTS } from '../constants';

export const messageService = {
  getContacts: () => api.get(ENDPOINTS.MESSAGES.CONTACTS),
  getUnreadCount: () => api.get(ENDPOINTS.MESSAGES.UNREAD_COUNT),
  getConversation: (peerId, params = {}) =>
    api.get(ENDPOINTS.MESSAGES.CONVERSATION(peerId), { params }),
  markRead: (peerId) => api.patch(ENDPOINTS.MESSAGES.MARK_READ(peerId)),
  send: (payload) => api.post(ENDPOINTS.MESSAGES.SEND, payload),
};
