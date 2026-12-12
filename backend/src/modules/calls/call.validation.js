import mongoose from 'mongoose';
import { CALL_STATUS_LIST, CALL_TYPE_LIST } from './call.constants.js';

export const validateCallIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.callId)) {
    return [{ field: 'callId', message: `Invalid callId: ${req.params.callId}` }];
  }
  return [];
};

export const validateInitiateCall = (req) => {
  const errors = [];
  const { receiverId, callType } = req.body || {};

  if (!receiverId || !mongoose.Types.ObjectId.isValid(receiverId)) {
    errors.push({ field: 'receiverId', message: 'Valid receiverId is required' });
  }
  if (!CALL_TYPE_LIST.includes(callType)) {
    errors.push({
      field: 'callType',
      message: `callType must be one of: ${CALL_TYPE_LIST.join(', ')}`,
    });
  }

  return errors;
};

export const validateRejectCall = (req) => {
  const errors = validateCallIdParam(req);
  const { reason } = req.body || {};

  if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length > 200)) {
    errors.push({ field: 'reason', message: 'Reason must be under 200 characters' });
  }

  return errors;
};

export const validateListCallsQuery = (req) => {
  const errors = [];
  const { page, limit, callType, status } = req.query;

  if (page !== undefined && (Number.isNaN(Number(page)) || Number(page) < 1)) {
    errors.push({ field: 'page', message: 'Page must be a positive number' });
  }
  if (limit !== undefined && (Number.isNaN(Number(limit)) || Number(limit) < 1)) {
    errors.push({ field: 'limit', message: 'Limit must be a positive number' });
  }
  if (callType && !CALL_TYPE_LIST.includes(callType)) {
    errors.push({
      field: 'callType',
      message: `callType must be one of: ${CALL_TYPE_LIST.join(', ')}`,
    });
  }
  if (status && !CALL_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `status must be one of: ${CALL_STATUS_LIST.join(', ')}`,
    });
  }

  return errors;
};
