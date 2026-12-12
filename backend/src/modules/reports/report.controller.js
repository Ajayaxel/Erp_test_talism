import { HTTP_STATUS, JOB_NAMES, JOB_QUEUES } from '../../constants/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import { processReportExportJob } from './report.jobs.js';
import * as reportService from './report.service.js';

export const getAnalyticsOverview = asyncHandler(async (req, res) => {
  const data = await reportService.getAnalyticsReport(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Analytics report generated successfully'));
});

export const exportReportInBackground = asyncHandler(async (req, res) => {
  const { format = 'excel', startDate = '', endDate = '', department = '' } = req.body || {};
  const payload = {
    format,
    filters: { startDate, endDate, department },
    requestedBy: req.user._id,
  };

  const job = await enqueueJob(JOB_QUEUES.REPORTS, JOB_NAMES.GENERATE_REPORT_EXPORT, payload, {
    fallback: () => processReportExportJob({ data: payload }),
  });

  res.status(HTTP_STATUS.ACCEPTED).json(
    new ApiResponse(
      HTTP_STATUS.ACCEPTED,
      { ...job, format },
      `${format.toUpperCase()} report export queued`
    )
  );
});
