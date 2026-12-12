import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as dashboardService from './dashboard.service.js';

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getAdminDashboard();
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Admin dashboard fetched successfully'));
});

export const getUserDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getUserDashboard(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'User dashboard fetched successfully'));
});
