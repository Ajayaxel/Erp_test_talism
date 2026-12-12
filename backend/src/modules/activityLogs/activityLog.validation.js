import mongoose from 'mongoose';
import { ACTIVITY_ACTION_LIST, ACTIVITY_ENTITY_LIST } from '../../constants/index.js';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const validateListActivityLogsQuery = (req) => {
  const errors = [];
  const { action, entityType, actorId, startDate, endDate } = req.query;

  if (action && !ACTIVITY_ACTION_LIST.includes(action)) {
    errors.push({ field: 'action', message: 'Invalid activity action filter' });
  }
  if (entityType && !ACTIVITY_ENTITY_LIST.includes(entityType)) {
    errors.push({ field: 'entityType', message: 'Invalid entityType filter' });
  }
  if (actorId && !mongoose.Types.ObjectId.isValid(actorId)) {
    errors.push({ field: 'actorId', message: 'Invalid actorId' });
  }
  if (startDate && !DATE_REGEX.test(startDate)) {
    errors.push({ field: 'startDate', message: 'Start date must be YYYY-MM-DD' });
  }
  if (endDate && !DATE_REGEX.test(endDate)) {
    errors.push({ field: 'endDate', message: 'End date must be YYYY-MM-DD' });
  }
  return errors;
};
