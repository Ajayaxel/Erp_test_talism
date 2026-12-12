import { env } from '../config/index.js';
import { HTTP_STATUS } from '../constants/index.js';
import { ApiError, logger } from '../utils/index.js';

const normalizeError = (err) => {
  if (err instanceof ApiError) {
    return err;
  }

  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new ApiError(HTTP_STATUS.BAD_REQUEST, 'Validation failed', details);
  }

  if (err.name === 'CastError') {
    return new ApiError(HTTP_STATUS.BAD_REQUEST, `Invalid value for ${err.path}: ${err.value}`);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return new ApiError(HTTP_STATUS.CONFLICT, `Duplicate value for ${field}`);
  }

  return new ApiError(
    err.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR,
    err.message || 'Internal Server Error'
  );
};

export const errorHandler = (err, req, res, _next) => {
  const apiError = normalizeError(err);

  if (apiError.statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR) {
    logger.error(`${req.method} ${req.originalUrl} failed`, {
      statusCode: apiError.statusCode,
      message: err.message,
      stack: err.stack,
    });
  } else {
    logger.warn(`${req.method} ${req.originalUrl} rejected`, {
      statusCode: apiError.statusCode,
      message: apiError.message,
    });
  }

  res.status(apiError.statusCode).json({
    success: false,
    statusCode: apiError.statusCode,
    message: apiError.message,
    ...(apiError.errors ? { errors: apiError.errors } : {}),
    ...(env.nodeEnv === 'development' && apiError.statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR
      ? { stack: err.stack }
      : {}),
  });
};
