import mongoose from 'mongoose';
import { MEETING_STATUS_LIST } from '../calls/call.constants.js';

export const validateMeetingIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.meetingId)) {
    return [{ field: 'meetingId', message: `Invalid meetingId: ${req.params.meetingId}` }];
  }
  return [];
};

export const validateCreateMeeting = (req) => {
  const errors = [];
  const { title, description, invitedUsers, scheduledFor } = req.body || {};

  if (typeof title !== 'string' || title.trim().length < 2 || title.trim().length > 140) {
    errors.push({ field: 'title', message: 'Meeting title must be between 2 and 140 characters' });
  }
  if (description !== undefined && typeof description !== 'string') {
    errors.push({ field: 'description', message: 'Description must be a string' });
  }
  if (invitedUsers !== undefined) {
    if (!Array.isArray(invitedUsers)) {
      errors.push({ field: 'invitedUsers', message: 'invitedUsers must be an array' });
    } else if (invitedUsers.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      errors.push({ field: 'invitedUsers', message: 'One or more invited user IDs are invalid' });
    }
  }
  if (scheduledFor) {
    const parsed = new Date(scheduledFor);
    if (Number.isNaN(parsed.getTime())) {
      errors.push({ field: 'scheduledFor', message: 'Invalid scheduledFor date' });
    }
  }

  return errors;
};

export const validateListMeetingsQuery = (req) => {
  const errors = [];
  const { page, limit, status } = req.query;

  if (page !== undefined && (Number.isNaN(Number(page)) || Number(page) < 1)) {
    errors.push({ field: 'page', message: 'Page must be a positive number' });
  }
  if (limit !== undefined && (Number.isNaN(Number(limit)) || Number(limit) < 1)) {
    errors.push({ field: 'limit', message: 'Limit must be a positive number' });
  }
  if (status && !MEETING_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `status must be one of: ${MEETING_STATUS_LIST.join(', ')}`,
    });
  }

  return errors;
};
