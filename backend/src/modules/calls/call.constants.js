export const CALL_TYPES = Object.freeze({
  AUDIO: 'audio',
  VIDEO: 'video',
});

export const CALL_TYPE_LIST = Object.freeze(Object.values(CALL_TYPES));

export const CALL_STATUSES = Object.freeze({
  RINGING: 'ringing',
  ONGOING: 'ongoing',
  COMPLETED: 'completed',
  REJECTED: 'rejected',
  MISSED: 'missed',
  CANCELLED: 'cancelled',
  BUSY: 'busy',
});

export const CALL_STATUS_LIST = Object.freeze(Object.values(CALL_STATUSES));

export const ACTIVE_CALL_STATUSES = Object.freeze([
  CALL_STATUSES.RINGING,
  CALL_STATUSES.ONGOING,
]);

export const CALL_RING_TIMEOUT_SECONDS = 45;

export const MEETING_STATUSES = Object.freeze({
  SCHEDULED: 'scheduled',
  ACTIVE: 'active',
  ENDED: 'ended',
});

export const MEETING_STATUS_LIST = Object.freeze(Object.values(MEETING_STATUSES));
