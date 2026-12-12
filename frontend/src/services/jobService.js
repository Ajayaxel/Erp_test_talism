import { api } from './api';
import { ENDPOINTS } from '../constants';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const jobService = {
  getOverview: () => api.get(ENDPOINTS.JOBS.OVERVIEW),
  getById: (queue, id) => api.get(ENDPOINTS.JOBS.BY_ID(queue, id)),
  trigger: (jobName) => api.post(ENDPOINTS.JOBS.TRIGGER, { jobName }),
  waitForCompletion: async (queue, jobId, { intervalMs = 500, timeoutMs = 30000 } = {}) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const res = await api.get(ENDPOINTS.JOBS.BY_ID(queue, jobId));
      const job = res.data;
      if (job?.state === 'completed') {
        return job.result;
      }
      if (job?.state === 'failed') {
        throw new Error(job.failedReason || 'Background job failed');
      }
      await sleep(intervalMs);
    }
    throw new Error('Background job is still processing in the queue. Check notifications shortly.');
  },
};
