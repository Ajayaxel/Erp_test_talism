import { HTTP_STATUS, JOB_NAMES, JOB_QUEUES } from '../../constants/index.js';
import {
  enqueueJob,
  getJobDetails as fetchBullJobDetails,
  getQueueMetrics,
} from '../../jobs/queues.js';
import { ApiError } from '../../utils/index.js';
import { syncTaskDeadlineAndOverdueNotifications } from '../notifications/notification.service.js';
import { processScheduledTasksJob } from '../tasks/task.jobs.js';

export const getBackgroundJobsOverview = async () => getQueueMetrics();

export const getBackgroundJobById = async (queueName, jobId) => {
  const details = await fetchBullJobDetails(queueName, jobId);
  if (!details) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Background job not found');
  }
  return details;
};

export const triggerScheduledJob = async (jobName, adminId) => {
  const fallback =
    jobName === JOB_NAMES.SEND_DEADLINE_REMINDERS
      ? () => syncTaskDeadlineAndOverdueNotifications(true)
      : () => processScheduledTasksJob({ updateProgress: async () => {} });

  return enqueueJob(
    JOB_QUEUES.SCHEDULER,
    jobName,
    { triggeredBy: adminId, manual: true },
    { fallback }
  );
};
