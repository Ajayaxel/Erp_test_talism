export const JOB_QUEUES = Object.freeze({
  EMAILS: 'emails',
  NOTIFICATIONS: 'notifications',
  REPORTS: 'reports',
  USERS: 'users',
  SCHEDULER: 'scheduler',
});

export const JOB_QUEUE_LIST = Object.freeze(Object.values(JOB_QUEUES));

export const JOB_NAMES = Object.freeze({
  SEND_WELCOME_EMAIL: 'send-welcome-email',
  TASK_ASSIGNMENT_NOTIFICATION: 'task-assignment-notification',
  GENERATE_REPORT_EXPORT: 'generate-report-export',
  BULK_USER_IMPORT: 'bulk-user-import',
  SEND_DEADLINE_REMINDERS: 'send-deadline-reminders',
  PROCESS_SCHEDULED_TASKS: 'process-scheduled-tasks',
  CLEANUP_STALE_CALLS: 'cleanup-stale-calls',
});

export const JOB_NAME_LIST = Object.freeze(Object.values(JOB_NAMES));
