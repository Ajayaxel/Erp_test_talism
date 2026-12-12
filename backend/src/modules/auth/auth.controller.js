import { HTTP_STATUS } from '../../constants/index.js';
import {
  ApiResponse,
  asyncHandler,
  getRefreshCookieOptions,
  parseCookies,
  REFRESH_COOKIE_NAME,
} from '../../utils/index.js';
import * as authService from './auth.service.js';

const clearRefreshCookie = (res) => {
  const { maxAge: _unused, ...clearOptions } = getRefreshCookieOptions();
  res.clearCookie(REFRESH_COOKIE_NAME, clearOptions);
};

export const login = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.loginUser(req.body);
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  res.status(HTTP_STATUS.OK).json(
    new ApiResponse(
      HTTP_STATUS.OK,
      { token: accessToken, accessToken, user },
      'Login successful'
    )
  );
});

export const refresh = asyncHandler(async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const incomingToken = cookies[REFRESH_COOKIE_NAME];

  try {
    const { accessToken, refreshToken, user } = await authService.refreshUserSession(incomingToken);
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

    res.status(HTTP_STATUS.OK).json(
      new ApiResponse(
        HTTP_STATUS.OK,
        { token: accessToken, accessToken, user },
        'Session refreshed'
      )
    );
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  await authService.logoutUser(cookies[REFRESH_COOKIE_NAME]);
  clearRefreshCookie(res);

  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, null, 'Logout successful'));
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getAuthenticatedUser(req.user._id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, user, 'Profile fetched'));
});

export const changePassword = asyncHandler(async (req, res) => {
  const { accessToken, refreshToken, user } = await authService.changeUserPassword(
    req.user._id,
    req.body
  );
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());

  res.status(HTTP_STATUS.OK).json(
    new ApiResponse(
      HTTP_STATUS.OK,
      { token: accessToken, accessToken, user },
      'Password updated successfully'
    )
  );
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateAuthenticatedProfile(req.user._id, req.body);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, user, 'Profile updated'));
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  const user = await authService.updateProfileAvatar(req.user._id, req.file);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, user, 'Profile picture updated'));
});
