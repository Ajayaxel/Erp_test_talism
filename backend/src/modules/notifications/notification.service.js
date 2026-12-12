import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  HTTP_STATUS,
  NOTIFICATION_TYPES,
  TASK_STATUSES,
  USER_STATUSES,
} from '../../constants/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { emitToUser } from '../../socket/ioRegistry.js';
import { ApiError, cache, logger } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { getGlobalSettings } from '../settings/settings.service.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';
import { Notification } from './notification.model.js';

let lastReminderSyncAt = 0;

const toLocalDateKey = (date = new Date()) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

export const createNotificationsForUsers = async ({
  recipientIds = [],
  senderId = null,
  type,
  title,
  message,
  entityType = null,
  entityId = null,
  dedupeKey = null,
}) => {
  const uniqueRecipients = [...new Set(recipientIds.map(String))];
  if (uniqueRecipients.length === 0) return [];

  const created = [];

  for (const recipientId of uniqueRecipients) {
    try {
      if (dedupeKey) {
        const exists = await Notification.exists({ recipient: recipientId, dedupeKey });
        if (exists) continue;
      }

      const doc = await Notification.create({
        recipient: recipientId,
        sender: senderId,
        type,
        title: title.trim(),
        message: message.trim(),
        entityType,
        entityId: entityId ? String(entityId) : null,
        dedupeKey,
      });

      const populated = await Notification.findById(doc._id)
        .populate('sender', 'name email role avatarUrl')
        .lean();

      created.push(populated);
      await cache.del(`notifications:unread:${recipientId}`);
      emitToUser(recipientId, 'notification:new', populated);
    } catch (err) {
      if (err.code !== 11000) {
        logger.error('Failed to create notification', { type, recipientId, error: err.message });
      }
    }
  }

  return created;
};

export const syncTaskDeadlineAndOverdueNotifications = async (force = false) => {
  const nowMs = Date.now();
  if (!force && nowMs - lastReminderSyncAt < 60000) {
    return { synced: false, createdCount: 0 };
  }
  lastReminderSyncAt = nowMs;

  const settings = await getGlobalSettings();
  if (!settings.enableDeadlineReminders && !settings.enableOverdueAlerts) {
    return { synced: true, createdCount: 0 };
  }

  const now = new Date();
  const todayKey = toLocalDateKey(now);
  const reminderCutoff = new Date(nowMs + settings.deadlineReminderHours * 3600000);

  const openTasks = await Task.find({
    status: { $in: [TASK_STATUSES.ASSIGNED, TASK_STATUSES.IN_PROGRESS] },
    dueDate: { $ne: null, $lte: reminderCutoff },
  })
    .select('title dueDate assignedTo assignedBy')
    .lean();

  let createdCount = 0;

  for (const task of openTasks) {
    const due = new Date(task.dueDate);
    if (due < now && settings.enableOverdueAlerts) {
      const recipients = [
        ...(task.assignedTo || []).map(String),
        ...(task.assignedBy ? [String(task.assignedBy)] : []),
      ];
      const docs = await createNotificationsForUsers({
        recipientIds: recipients,
        type: NOTIFICATION_TYPES.TASK_OVERDUE,
        title: 'Task overdue',
        message: `"${task.title}" passed its due date (${toLocalDateKey(due)}).`,
        entityType: 'task',
        entityId: task._id,
        dedupeKey: `overdue:${task._id}:${todayKey}`,
      });
      createdCount += docs.length;
    } else if (due >= now && settings.enableDeadlineReminders) {
      const recipients = [
        ...(task.assignedTo || []).map(String),
        ...(task.assignedBy ? [String(task.assignedBy)] : []),
      ];
      const docs = await createNotificationsForUsers({
        recipientIds: recipients,
        type: NOTIFICATION_TYPES.TASK_DEADLINE_REMINDER,
        title: 'Task deadline approaching',
        message: `"${task.title}" is due on ${toLocalDateKey(due)}.`,
        entityType: 'task',
        entityId: task._id,
        dedupeKey: `deadline:${task._id}:${todayKey}`,
      });
      createdCount += docs.length;
    }
  }

  return { synced: true, createdCount };
};

export const getUnreadCount = async (userId) => {
  const cacheKey = `notifications:unread:${String(userId)}`;
  const cached = await cache.get(cacheKey);
  if (cached !== null) return cached;

  const count = await Notification.countDocuments({ recipient: userId, isRead: false });
  await cache.set(cacheKey, count, 60);
  return count;
};

export const listMyNotifications = async (
  userId,
  { type, isRead, page = 1, limit = 20 } = {}
) => {
  await syncTaskDeadlineAndOverdueNotifications(false);

  const filter = { recipient: userId };
  if (type) filter.type = type;
  if (isRead === 'true') filter.isRead = true;
  if (isRead === 'false') filter.isRead = false;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate('sender', 'name email role avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Notification.countDocuments(filter),
    getUnreadCount(userId),
  ]);

  return {
    items,
    unreadCount,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const listAllTeamNotifications = async ({
  type,
  isRead,
  page = 1,
  limit = 20,
} = {}) => {
  await syncTaskDeadlineAndOverdueNotifications(false);

  const filter = {};
  if (type) filter.type = type;
  if (isRead === 'true') filter.isRead = true;
  if (isRead === 'false') filter.isRead = false;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Notification.find(filter)
      .populate('sender', 'name email role avatarUrl')
      .populate('recipient', 'name email role department avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Notification.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const markNotificationRead = async (userId, notificationId) => {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, recipient: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  )
    .populate('sender', 'name email role')
    .lean();

  if (!updated) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Notification not found');
  }
  await cache.del(`notifications:unread:${String(userId)}`);
  return updated;
};

export const markAllNotificationsRead = async (userId) => {
  const result = await Notification.updateMany(
    { recipient: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  await cache.del(`notifications:unread:${String(userId)}`);
  return result.modifiedCount || 0;
};

export const deleteMyNotification = async (userId, notificationId) => {
  const deleted = await Notification.findOneAndDelete({
    _id: notificationId,
    recipient: userId,
  }).lean();

  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Notification not found');
  }
  await cache.del(`notifications:unread:${String(userId)}`);
  return deleted;
};

export const sendAdminAnnouncement = async (
  { title, message, targetRole = 'all' },
  adminId
) => {
  const filter = {
    status: USER_STATUSES.ACTIVE,
    _id: { $ne: adminId },
  };
  if (targetRole && targetRole !== 'all') {
    filter.role = targetRole;
  }

  const targets = await User.find(filter).select('_id').lean();
  const recipientIds = targets.map((u) => String(u._id));

  const created = await createNotificationsForUsers({
    recipientIds,
    senderId: adminId,
    type: NOTIFICATION_TYPES.ANNOUNCEMENT,
    title,
    message,
    entityType: 'announcement',
  });

  await recordActivity({
    actorId: adminId,
    action: ACTIVITY_ACTIONS.ANNOUNCEMENT_SENT,
    entityType: ACTIVITY_ENTITIES.ANNOUNCEMENT,
    description: `Broadcast announcement "${title.trim()}" to ${created.length} users`,
    metadata: { title: title.trim(), targetRole, recipientCount: created.length },
  });

  return {
    sentCount: created.length,
  };
};
