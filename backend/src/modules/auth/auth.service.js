import { ACTIVITY_ACTIONS, ACTIVITY_ENTITIES, HTTP_STATUS, USER_STATUSES } from '../../constants/index.js';
import { removeUploadedFile } from '../../middlewares/index.js';
import {
  ApiError,
  cache,
  comparePassword,
  hashPassword,
  hashToken,
  signAuthToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { User } from '../users/user.model.js';

const issueTokensForUser = async (userDoc) => {
  const accessToken = signAuthToken({
    sub: userDoc._id.toString(),
    role: userDoc.role,
  });
  const refreshToken = signRefreshToken({ sub: userDoc._id.toString() });

  userDoc.refreshTokenHash = hashToken(refreshToken);
  await userDoc.save();

  return {
    accessToken,
    refreshToken,
    user: userDoc.toJSON(),
  };
};

export const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  if (user.status !== USER_STATUSES.ACTIVE) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Your account has been deactivated');
  }

  const isPasswordValid = await comparePassword(password, user.password);
  if (!isPasswordValid) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid email or password');
  }

  return issueTokensForUser(user);
};

export const refreshUserSession = async (refreshToken) => {
  if (!refreshToken) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Session expired. Please log in again.');
    }
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Invalid refresh token');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || user.status !== USER_STATUSES.ACTIVE) {
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Session is no longer valid');
  }

  if (!user.refreshTokenHash || user.refreshTokenHash !== hashToken(refreshToken)) {
    user.refreshTokenHash = null;
    await user.save();
    throw new ApiError(HTTP_STATUS.UNAUTHORIZED, 'Refresh token revoked or reused');
  }

  return issueTokensForUser(user);
};

export const logoutUser = async (refreshToken) => {
  if (!refreshToken) return;

  try {
    const decoded = verifyRefreshToken(refreshToken);
    await User.findByIdAndUpdate(decoded.sub, { refreshTokenHash: null });
  } catch {
    // Token already expired or invalid; cookie clearing on controller still succeeds
  }
};

export const getAuthenticatedUser = async (userId) => {
  const user = await User.findById(userId).lean();
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }
  return user;
};

export const changeUserPassword = async (userId, { currentPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  const isCurrentValid = await comparePassword(currentPassword, user.password);
  if (!isCurrentValid) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Current password is incorrect');
  }

  user.password = await hashPassword(newPassword);
  user.mustChangePassword = false;
  const result = await issueTokensForUser(user);

  await recordActivity({
    actorId: user._id,
    action: ACTIVITY_ACTIONS.PASSWORD_CHANGED,
    entityType: ACTIVITY_ENTITIES.USER,
    entityId: user._id,
    description: `${user.name} changed their account password`,
  });

  return result;
};

export const updateAuthenticatedProfile = async (userId, payload) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  if (payload.name !== undefined) user.name = payload.name.trim();
  if (payload.phone !== undefined) user.phone = payload.phone.trim();
  if (payload.department !== undefined) user.department = payload.department.trim();
  if (payload.designation !== undefined) user.designation = payload.designation.trim();

  if (payload.preferences) {
    user.preferences = {
      emailNotifications:
        payload.preferences.emailNotifications ?? user.preferences?.emailNotifications ?? true,
      compactMode: payload.preferences.compactMode ?? user.preferences?.compactMode ?? false,
      defaultNavLayout:
        payload.preferences.defaultNavLayout ?? user.preferences?.defaultNavLayout ?? 'topnav',
    };
  }

  await user.save();

  await Promise.all([
    recordActivity({
      actorId: user._id,
      action: ACTIVITY_ACTIONS.USER_UPDATED,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: user._id,
      description: `${user.name} updated their profile details & account preferences`,
    }),
    cache.delByPrefix('dashboard:'),
  ]);

  return user.toJSON();
};

export const updateProfileAvatar = async (userId, file) => {
  if (!file) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Please select an image file to upload');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  const previousAvatar = user.avatarUrl;
  user.avatarUrl = `/uploads/avatars/${file.filename}`;
  await user.save();

  if (previousAvatar && previousAvatar !== user.avatarUrl) {
    removeUploadedFile(previousAvatar);
  }

  await cache.delByPrefix('dashboard:');

  return user.toJSON();
};
