import mongoose from 'mongoose';
import {
  TASK_PRIORITY_LIST,
  TASK_REVIEW_STATUSES,
  TASK_REVIEW_STATUS_LIST,
  TASK_STATUS_LIST,
} from '../../constants/index.js';

const isValidDateInput = (value) => {
  if (value === null || value === '') return true;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
};

const validateAssignees = (assignedTo, errors) => {
  if (!Array.isArray(assignedTo) || assignedTo.length === 0) {
    errors.push({ field: 'assignedTo', message: 'Select at least one assigned user' });
    return;
  }

  const invalid = assignedTo.some((id) => !mongoose.Types.ObjectId.isValid(id));
  if (invalid) {
    errors.push({ field: 'assignedTo', message: 'One or more assigned user IDs are invalid' });
  }
};

export const validateTaskIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return [{ field: 'id', message: `Invalid value for id: ${req.params.id}` }];
  }
  return [];
};

export const validateListTasksQuery = (req) => {
  const errors = [];
  const { page, limit, status, priority, assignedTo, reviewStatus } = req.query;

  if (page !== undefined && (Number.isNaN(Number(page)) || Number(page) < 1)) {
    errors.push({ field: 'page', message: 'Page must be a positive number' });
  }
  if (limit !== undefined && (Number.isNaN(Number(limit)) || Number(limit) < 1)) {
    errors.push({ field: 'limit', message: 'Limit must be a positive number' });
  }
  if (status && !TASK_STATUS_LIST.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${TASK_STATUS_LIST.join(', ')}` });
  }
  if (reviewStatus && !TASK_REVIEW_STATUS_LIST.includes(reviewStatus)) {
    errors.push({
      field: 'reviewStatus',
      message: `Review status must be one of: ${TASK_REVIEW_STATUS_LIST.join(', ')}`,
    });
  }
  if (priority && !TASK_PRIORITY_LIST.includes(priority)) {
    errors.push({
      field: 'priority',
      message: `Priority must be one of: ${TASK_PRIORITY_LIST.join(', ')}`,
    });
  }
  if (assignedTo && !mongoose.Types.ObjectId.isValid(assignedTo)) {
    errors.push({ field: 'assignedTo', message: 'Invalid assignedTo user ID' });
  }

  return errors;
};

export const validateCreateTask = (req) => {
  const errors = [];
  const { title, description, assignedTo, priority, status, startDate, dueDate } = req.body || {};

  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120) {
    errors.push({ field: 'title', message: 'Title must be between 2 and 120 characters' });
  }

  if (description !== undefined && typeof description !== 'string') {
    errors.push({ field: 'description', message: 'Description must be a string' });
  }

  validateAssignees(assignedTo, errors);

  if (priority !== undefined && !TASK_PRIORITY_LIST.includes(priority)) {
    errors.push({
      field: 'priority',
      message: `Priority must be one of: ${TASK_PRIORITY_LIST.join(', ')}`,
    });
  }

  if (status !== undefined && !TASK_STATUS_LIST.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${TASK_STATUS_LIST.join(', ')}` });
  }

  if (startDate !== undefined && !isValidDateInput(startDate)) {
    errors.push({ field: 'startDate', message: 'Invalid start date' });
  }

  if (dueDate !== undefined && !isValidDateInput(dueDate)) {
    errors.push({ field: 'dueDate', message: 'Invalid due date' });
  }

  if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
    errors.push({ field: 'dueDate', message: 'Due date cannot be earlier than start date' });
  }

  return errors;
};

export const validateUpdateTask = (req) => {
  const errors = validateTaskIdParam(req);
  const { title, description, assignedTo, priority, status, startDate, dueDate } = req.body || {};

  if (
    title !== undefined &&
    (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 120)
  ) {
    errors.push({ field: 'title', message: 'Title must be between 2 and 120 characters' });
  }

  if (description !== undefined && typeof description !== 'string') {
    errors.push({ field: 'description', message: 'Description must be a string' });
  }

  if (assignedTo !== undefined) {
    validateAssignees(assignedTo, errors);
  }

  if (priority !== undefined && !TASK_PRIORITY_LIST.includes(priority)) {
    errors.push({
      field: 'priority',
      message: `Priority must be one of: ${TASK_PRIORITY_LIST.join(', ')}`,
    });
  }

  if (status !== undefined && !TASK_STATUS_LIST.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${TASK_STATUS_LIST.join(', ')}` });
  }

  if (startDate !== undefined && !isValidDateInput(startDate)) {
    errors.push({ field: 'startDate', message: 'Invalid start date' });
  }

  if (dueDate !== undefined && !isValidDateInput(dueDate)) {
    errors.push({ field: 'dueDate', message: 'Invalid due date' });
  }

  if (startDate && dueDate && new Date(dueDate) < new Date(startDate)) {
    errors.push({ field: 'dueDate', message: 'Due date cannot be earlier than start date' });
  }

  return errors;
};

export const validateUpdateTaskStatus = (req) => {
  const errors = validateTaskIdParam(req);
  const { status } = req.body || {};

  if (!TASK_STATUS_LIST.includes(status)) {
    errors.push({ field: 'status', message: `Status must be one of: ${TASK_STATUS_LIST.join(', ')}` });
  }

  return errors;
};

export const validateAddComment = (req) => {
  const errors = validateTaskIdParam(req);
  const { text } = req.body || {};

  if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 1000) {
    errors.push({ field: 'text', message: 'Comment text must be between 1 and 1000 characters' });
  }

  return errors;
};

export const validateUpdateTaskProgress = (req) => {
  const errors = validateTaskIdParam(req);
  const { progress } = req.body || {};

  if (
    progress === undefined ||
    Number.isNaN(Number(progress)) ||
    Number(progress) < 0 ||
    Number(progress) > 100
  ) {
    errors.push({ field: 'progress', message: 'Progress must be a number between 0 and 100' });
  }

  return errors;
};

export const validateAttachmentIdParam = (req) => {
  const errors = validateTaskIdParam(req);
  if (!mongoose.Types.ObjectId.isValid(req.params.attachmentId)) {
    errors.push({ field: 'attachmentId', message: 'Invalid attachmentId' });
  }
  return errors;
};

export const validateReviewTask = (req) => {
  const errors = validateTaskIdParam(req);
  const { decision, rejectionReason } = req.body || {};

  if (![TASK_REVIEW_STATUSES.APPROVED, TASK_REVIEW_STATUSES.REJECTED].includes(decision)) {
    errors.push({ field: 'decision', message: 'Decision must be approved or rejected' });
  }

  if (decision === TASK_REVIEW_STATUSES.REJECTED) {
    if (
      typeof rejectionReason !== 'string' ||
      rejectionReason.trim().length < 5 ||
      rejectionReason.trim().length > 1000
    ) {
      errors.push({
        field: 'rejectionReason',
        message: 'Rejection reason must be between 5 and 1000 characters',
      });
    }
  }

  return errors;
};

export const validateCalendarQuery = (req) => {
  const errors = [];
  const { month, startDate, endDate, userId } = req.query;

  if (month && !/^\d{4}-\d{2}$/.test(month)) {
    errors.push({ field: 'month', message: 'Month must be YYYY-MM' });
  }
  if (startDate && !isValidDateInput(startDate)) {
    errors.push({ field: 'startDate', message: 'Invalid startDate' });
  }
  if (endDate && !isValidDateInput(endDate)) {
    errors.push({ field: 'endDate', message: 'Invalid endDate' });
  }
  if (userId && !mongoose.Types.ObjectId.isValid(userId)) {
    errors.push({ field: 'userId', message: 'Invalid userId' });
  }
  return errors;
};
