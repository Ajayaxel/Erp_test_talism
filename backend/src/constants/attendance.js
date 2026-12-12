export const ATTENDANCE_STATUSES = Object.freeze({
  PRESENT: 'present',
  LATE: 'late',
  HALF_DAY: 'half_day',
  ABSENT: 'absent',
  ON_LEAVE: 'on_leave',
});

export const ATTENDANCE_STATUS_LIST = Object.freeze(Object.values(ATTENDANCE_STATUSES));

export const LEAVE_TYPES = Object.freeze({
  CASUAL: 'casual',
  SICK: 'sick',
  ANNUAL: 'annual',
  UNPAID: 'unpaid',
});

export const LEAVE_TYPE_LIST = Object.freeze(Object.values(LEAVE_TYPES));

export const LEAVE_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
});

export const LEAVE_STATUS_LIST = Object.freeze(Object.values(LEAVE_STATUSES));
