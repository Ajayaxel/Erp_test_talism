import { HTTP_STATUS, USER_STATUSES } from '../constants/index.js';
import { User } from '../modules/users/user.model.js';
import { ApiError, asyncHandler, verifyAuthToken } from '../utils/index.js';

/**
 * Verify JWT Bearer token, load active user, and attach to req.user.
 */
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication token is required');
  }

  let decoded;
  try {
    decoded = verifyAuthToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Session expired. Please log in again.');
    }
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid authentication token');
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'User account no longer exists');
  }

  if (user.status !== USER_STATUSES.ACTIVE) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Your account has been deactivated');
  }

  req.user = user;
  next();
});

/**
 * Role-based access control (RBAC) guard middleware.
 * @param {...string} allowedRoles
 */
export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Authentication required'));
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
    return next(new ApiError(HTTP_STATUS.FORBIDDEN, 'Insufficient permissions'));
  }

  return next();
};
