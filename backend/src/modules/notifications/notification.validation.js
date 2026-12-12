import mongoose from 'mongoose';
import { NOTIFICATION_TYPE_LIST, USER_ROLE_LIST } from '../../constants/index.js';

export const validateNotificationIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return [{ field: 'id', message: `Invalid value for id: ${req.params.id}` }];
  }
  return [];
};

export const validateListNotificationsQuery = (req) => {
  const errors = [];
  const { type, isRead } = req.query;

  if (type && !NOTIFICATION_TYPE_LIST.includes(type)) {
    errors.push({ field: 'type', message: 'Invalid notification type filter' });
  }
  if (isRead !== undefined && isRead !== '' && !['true', 'false'].includes(isRead)) {
    errors.push({ field: 'isRead', message: 'isRead must be true or false' });
  }
  return errors;
};

export const validateAnnouncement = (req) => {
  const errors = [];
  const { title, message, targetRole } = req.body || {};

  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 140) {
    errors.push({ field: 'title', message: 'Title must be between 2 and 140 characters' });
  }
  if (typeof message !== 'string' || message.trim().length < 3 || message.trim().length > 1000) {
    errors.push({ field: 'message', message: 'Message must be between 3 and 1000 characters' });
  }
  if (targetRole && targetRole !== 'all' && !USER_ROLE_LIST.includes(targetRole)) {
    errors.push({ field: 'targetRole', message: 'Invalid targetRole' });
  }

  return errors;
};
