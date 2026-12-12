import { env } from '../../config/index.js';
import { ACTIVITY_ACTIONS, ACTIVITY_ENTITIES } from '../../constants/index.js';
import { cache } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { Settings } from './settings.model.js';

const SETTINGS_CACHE_KEY = 'settings:global';

export const getGlobalSettings = async () => {
  const cached = await cache.get(SETTINGS_CACHE_KEY);
  if (cached) return cached;

  const settings = await Settings.findOneAndUpdate(
    { key: 'global' },
    {
      $setOnInsert: {
        key: 'global',
        organizationName: 'OpsCore ERP',
        workStartTime: env.attendance.workStartTime,
        lateGraceMinutes: env.attendance.lateGraceMinutes,
        halfDayMinMinutes: env.attendance.halfDayMinMinutes,
        deadlineReminderHours: 24,
        enableDeadlineReminders: true,
        enableOverdueAlerts: true,
      },
    },
    { upsert: true, new: true }
  )
    .populate('updatedBy', 'name email avatarUrl')
    .lean();

  await cache.set(SETTINGS_CACHE_KEY, settings, 300);
  return settings;
};

export const updateGlobalSettings = async (payload, adminId) => {
  const updates = { updatedBy: adminId };
  if (payload.organizationName !== undefined) {
    updates.organizationName = payload.organizationName.trim();
  }
  if (payload.workStartTime !== undefined) updates.workStartTime = payload.workStartTime;
  if (payload.lateGraceMinutes !== undefined) {
    updates.lateGraceMinutes = Number(payload.lateGraceMinutes);
  }
  if (payload.halfDayMinMinutes !== undefined) {
    updates.halfDayMinMinutes = Number(payload.halfDayMinMinutes);
  }
  if (payload.deadlineReminderHours !== undefined) {
    updates.deadlineReminderHours = Number(payload.deadlineReminderHours);
  }
  if (payload.enableDeadlineReminders !== undefined) {
    updates.enableDeadlineReminders = payload.enableDeadlineReminders;
  }
  if (payload.enableOverdueAlerts !== undefined) {
    updates.enableOverdueAlerts = payload.enableOverdueAlerts;
  }

  const settings = await Settings.findOneAndUpdate(
    { key: 'global' },
    { $set: updates },
    { upsert: true, new: true, runValidators: true }
  )
    .populate('updatedBy', 'name email avatarUrl')
    .lean();

  await cache.del(SETTINGS_CACHE_KEY);

  await recordActivity({
    actorId: adminId,
    action: ACTIVITY_ACTIONS.SETTINGS_UPDATED,
    entityType: ACTIVITY_ENTITIES.SETTINGS,
    entityId: settings._id,
    description: 'Updated system configuration & attendance/notification policies',
    metadata: updates,
  });

  return settings;
};
