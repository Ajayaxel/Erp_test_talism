export const NOTIFICATION_TYPES = Object.freeze({
  TASK_ASSIGNED: 'task_assigned',
  TASK_DEADLINE_REMINDER: 'task_deadline_reminder',
  TASK_OVERDUE: 'task_overdue',
  TASK_COMPLETED: 'task_completed',
  TASK_APPROVED: 'task_approved',
  TASK_REJECTED: 'task_rejected',
  TASK_REASSIGNED: 'task_reassigned',
  PASSWORD_RESET: 'password_reset',
  ANNOUNCEMENT: 'announcement',
  NEW_MESSAGE: 'new_message',
  CALL_MISSED: 'call_missed',
  MEETING_INVITE: 'meeting_invite',
});

export const NOTIFICATION_TYPE_LIST = Object.freeze(Object.values(NOTIFICATION_TYPES));
