import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as healthService from './health.service.js';

export const getHealthStatus = asyncHandler(async (_req, res) => {
  const payload = healthService.getSystemHealth();
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, payload, 'Health check passed'));
});
