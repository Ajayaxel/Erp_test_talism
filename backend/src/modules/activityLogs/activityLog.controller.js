import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as activityLogService from './activityLog.service.js';

export const getActivityLogs = asyncHandler(async (req, res) => {
  const data = await activityLogService.listActivityLogs(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Activity logs fetched successfully'));
});
