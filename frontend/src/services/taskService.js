import { api } from './api';
import { ENDPOINTS } from '../constants';

export const taskService = {
  list: (params = {}) => api.get(ENDPOINTS.TASKS.BASE, { params }),
  listMyTasks: (params = {}) => api.get(ENDPOINTS.TASKS.MY_TASKS, { params }),
  getCalendar: (params = {}) => api.get(ENDPOINTS.TASKS.CALENDAR, { params }),
  getById: (id) => api.get(ENDPOINTS.TASKS.BY_ID(id)),
  create: (payload) => api.post(ENDPOINTS.TASKS.BASE, payload),
  update: (id, payload) => api.put(ENDPOINTS.TASKS.BY_ID(id), payload),
  updateStatus: (id, status) => api.patch(ENDPOINTS.TASKS.STATUS(id), { status }),
  updateProgress: (id, progress) => api.patch(ENDPOINTS.TASKS.PROGRESS(id), { progress }),
  reviewWork: (id, payload) => api.patch(ENDPOINTS.TASKS.REVIEW(id), payload),
  addComment: (id, text) => api.post(ENDPOINTS.TASKS.COMMENTS(id), { text }),
  uploadAttachment: (id, file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(ENDPOINTS.TASKS.ATTACHMENTS(id), formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  removeAttachment: (id, attachmentId) =>
    api.delete(ENDPOINTS.TASKS.REMOVE_ATTACHMENT(id, attachmentId)),
  remove: (id) => api.delete(ENDPOINTS.TASKS.BY_ID(id)),
};
