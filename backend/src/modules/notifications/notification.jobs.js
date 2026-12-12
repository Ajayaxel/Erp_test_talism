import {
  createNotificationsForUsers,
  syncTaskDeadlineAndOverdueNotifications,
} from './notification.service.js';

export const processTaskAssignmentNotificationJob = async (job) => {
  await job.updateProgress?.(25);
  const created = await createNotificationsForUsers(job.data || {});
  await job.updateProgress?.(100);
  return {
    deliveredCount: created.length,
  };
};

export const processDeadlineRemindersJob = async (job) => {
  await job.updateProgress?.(20);
  const result = await syncTaskDeadlineAndOverdueNotifications(true);
  await job.updateProgress?.(100);
  return {
    ...result,
    ranAt: new Date().toISOString(),
  };
};
