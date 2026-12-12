import mongoose from 'mongoose';
import {
  ATTENDANCE_STATUS_LIST,
  LEAVE_STATUSES,
  LEAVE_STATUS_LIST,
  LEAVE_TYPE_LIST,
} from '../../constants/index.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_REGEX = /^\d{4}-\d{2}$/;

export const validateAttendanceNotes = (req) => {
  const { notes } = req.body || {};
  if (notes !== undefined && typeof notes !== 'string') {
    return [{ field: 'notes', message: 'Notes must be a string' }];
  }
  if (typeof notes === 'string' && notes.trim().length > 500) {
    return [{ field: 'notes', message: 'Notes cannot exceed 500 characters' }];
  }
  return [];
};

export const validateDailyQuery = (req) => {
  const errors = [];
  const { date, status } = req.query;

  if (date && !DATE_REGEX.test(date)) {
    errors.push({ field: 'date', message: 'Date must be in YYYY-MM-DD format' });
  }
  if (status && !ATTENDANCE_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${ATTENDANCE_STATUS_LIST.join(', ')}`,
    });
  }
  return errors;
};

export const validateMonthlyQuery = (req) => {
  const errors = [];
  const { month, userId, status } = req.query;

  if (month && !MONTH_REGEX.test(month)) {
    errors.push({ field: 'month', message: 'Month must be in YYYY-MM format' });
  }
  if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
    errors.push({ field: 'userId', message: 'Invalid userId' });
  }
  if (status && !ATTENDANCE_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${ATTENDANCE_STATUS_LIST.join(', ')}`,
    });
  }
  return errors;
};

export const validateReportQuery = (req) => {
  const errors = [];
  const { startDate, endDate, month, userId } = req.query;

  if (month && !MONTH_REGEX.test(month)) {
    errors.push({ field: 'month', message: 'Month must be in YYYY-MM format' });
  }
  if (startDate && !DATE_REGEX.test(startDate)) {
    errors.push({ field: 'startDate', message: 'Start date must be YYYY-MM-DD' });
  }
  if (endDate && !DATE_REGEX.test(endDate)) {
    errors.push({ field: 'endDate', message: 'End date must be YYYY-MM-DD' });
  }
  if (startDate && endDate && endDate < startDate) {
    errors.push({ field: 'endDate', message: 'End date cannot be earlier than start date' });
  }
  if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
    errors.push({ field: 'userId', message: 'Invalid userId' });
  }
  return errors;
};

export const validateCreateLeave = (req) => {
  const errors = [];
  const { leaveType, startDate, endDate, reason } = req.body || {};

  if (leaveType !== undefined && !LEAVE_TYPE_LIST.includes(leaveType)) {
    errors.push({
      field: 'leaveType',
      message: `Leave type must be one of: ${LEAVE_TYPE_LIST.join(', ')}`,
    });
  }
  if (!startDate || !DATE_REGEX.test(startDate)) {
    errors.push({ field: 'startDate', message: 'Valid start date (YYYY-MM-DD) is required' });
  }
  if (!endDate || !DATE_REGEX.test(endDate)) {
    errors.push({ field: 'endDate', message: 'Valid end date (YYYY-MM-DD) is required' });
  }
  if (startDate && endDate && DATE_REGEX.test(startDate) && DATE_REGEX.test(endDate) && endDate < startDate) {
    errors.push({ field: 'endDate', message: 'End date cannot be earlier than start date' });
  }
  if (typeof reason !== 'string' || reason.trim().length < 3 || reason.trim().length > 1000) {
    errors.push({ field: 'reason', message: 'Reason must be between 3 and 1000 characters' });
  }

  return errors;
};

export const validateLeaveIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return [{ field: 'id', message: `Invalid value for id: ${req.params.id}` }];
  }
  return [];
};

export const validateReviewLeave = (req) => {
  const errors = validateLeaveIdParam(req);
  const { status, reviewNote } = req.body || {};

  if (![LEAVE_STATUSES.APPROVED, LEAVE_STATUSES.REJECTED].includes(status)) {
    errors.push({ field: 'status', message: 'Review status must be approved or rejected' });
  }
  if (reviewNote !== undefined && typeof reviewNote !== 'string') {
    errors.push({ field: 'reviewNote', message: 'Review note must be a string' });
  }
  return errors;
};

export const validateListLeavesQuery = (req) => {
  const errors = [];
  const { status, leaveType, userId } = req.query;

  if (status && !LEAVE_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${LEAVE_STATUS_LIST.join(', ')}`,
    });
  }
  if (leaveType && !LEAVE_TYPE_LIST.includes(leaveType)) {
    errors.push({
      field: 'leaveType',
      message: `Leave type must be one of: ${LEAVE_TYPE_LIST.join(', ')}`,
    });
  }
  if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
    errors.push({ field: 'userId', message: 'Invalid userId' });
  }
  return errors;
};
