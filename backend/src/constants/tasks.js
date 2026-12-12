export const TASK_PRIORITIES = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
});

export const TASK_PRIORITY_LIST = Object.freeze(Object.values(TASK_PRIORITIES));

export const TASK_STATUSES = Object.freeze({
  ASSIGNED: 'assigned',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
});

export const TASK_STATUS_LIST = Object.freeze(Object.values(TASK_STATUSES));

export const TASK_REVIEW_STATUSES = Object.freeze({
  NONE: 'none',
  PENDING_REVIEW: 'pending_review',
  APPROVED: 'approved',
  REJECTED: 'rejected',
});

export const TASK_REVIEW_STATUS_LIST = Object.freeze(Object.values(TASK_REVIEW_STATUSES));
