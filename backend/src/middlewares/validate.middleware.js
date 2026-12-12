import { HTTP_STATUS } from '../constants/index.js';
import { ApiError } from '../utils/index.js';

/**
 * Reusable Express middleware to execute a feature validation function.
 * @param {(req: import('express').Request) => Array<{ field: string, message: string }>} validator
 */
export const validate = (validator) => (req, _res, next) => {
  const errors = validator(req);

  if (Array.isArray(errors) && errors.length > 0) {
    return next(new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', errors));
  }

  return next();
};
