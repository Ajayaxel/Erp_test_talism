import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as settingsService from './settings.service.js';

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await settingsService.getGlobalSettings();
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, settings, 'Settings fetched successfully'));
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateGlobalSettings(req.body, req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, settings, 'Settings updated successfully'));
});
