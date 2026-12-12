import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as jobService from './job.service.js';

export const getJobsOverview = asyncHandler(async (_req, res) => {
  const overview = await jobService.getBackgroundJobsOverview();
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, overview, 'Background job metrics fetched'));
});

export const getJobStatus = asyncHandler(async (req, res) => {
  const job = await jobService.getBackgroundJobById(req.params.queue, req.params.id);
  res.status(HTTP_STATUS.OK).json(new ApiResponse(HTTP_STATUS.OK, job, 'Job status fetched'));
});

export const triggerJob = asyncHandler(async (req, res) => {
  const result = await jobService.triggerScheduledJob(req.body.jobName, req.user._id);
  res
    .status(HTTP_STATUS.ACCEPTED)
    .json(new ApiResponse(HTTP_STATUS.ACCEPTED, result, `Scheduled job "${req.body.jobName}" queued`));
});
