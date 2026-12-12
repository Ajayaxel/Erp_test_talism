import { Queue } from 'bullmq';
import { env } from '../config/index.js';
import { JOB_NAMES, JOB_QUEUE_LIST, JOB_QUEUES } from '../constants/index.js';
import { logger } from '../utils/logger.js';
import { createBullConnection, isQueueEnabled } from './connection.js';

const QUEUE_PREFIX = 'erp:bullmq';
const queueRegistry = new Map();
let sharedQueueConnection = null;

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: {
    age: 86400,
    count: 200,
  },
  removeOnFail: {
    age: 604800,
    count: 500,
  },
};

export const getQueue = (queueName) => {
  if (!JOB_QUEUE_LIST.includes(queueName)) {
    throw new Error(`Unsupported BullMQ queue: ${queueName}`);
  }
  if (!isQueueEnabled()) return null;

  if (!queueRegistry.has(queueName)) {
    if (!sharedQueueConnection) {
      sharedQueueConnection = createBullConnection('queues');
    }
    const queue = new Queue(queueName, {
      connection: sharedQueueConnection,
      prefix: QUEUE_PREFIX,
      defaultJobOptions: DEFAULT_JOB_OPTIONS,
    });
    queue.on('error', (err) => {
      logger.warn('BullMQ queue error', { queue: queueName, error: err.message });
    });
    queueRegistry.set(queueName, queue);
  }

  return queueRegistry.get(queueName);
};

export const enqueueJob = async (queueName, jobName, data = {}, options = {}) => {
  const { fallback, ...bullOptions } = options;
  const queue = getQueue(queueName);

  if (!queue) {
    if (typeof fallback === 'function') {
      queueMicrotask(() => {
        Promise.resolve(fallback(data)).catch((err) => {
          logger.error('Fallback job execution failed', { queue: queueName, jobName, error: err.message });
        });
      });
    }
    return {
      queued: false,
      queue: queueName,
      name: jobName,
      jobId: null,
      mode: typeof fallback === 'function' ? 'inline-fallback' : 'skipped',
    };
  }

  try {
    const job = await queue.add(jobName, data, bullOptions);
    return {
      queued: true,
      queue: queueName,
      name: jobName,
      jobId: String(job.id),
      mode: 'bullmq',
    };
  } catch (err) {
    logger.warn('Failed to enqueue BullMQ job; checking fallback', {
      queue: queueName,
      jobName,
      error: err.message,
    });
    if (typeof fallback === 'function') {
      queueMicrotask(() => {
        Promise.resolve(fallback(data)).catch((fallbackErr) => {
          logger.error('Fallback job execution failed', {
            queue: queueName,
            jobName,
            error: fallbackErr.message,
          });
        });
      });
    }
    return {
      queued: false,
      queue: queueName,
      name: jobName,
      jobId: null,
      mode: typeof fallback === 'function' ? 'inline-fallback' : 'error',
    };
  }
};

export const registerScheduledJobs = async () => {
  const schedulerQueue = getQueue(JOB_QUEUES.SCHEDULER);
  if (!schedulerQueue) return [];

  const schedules = [
    {
      id: 'deadline-reminders-cron',
      pattern: env.jobs.deadlineReminderCron,
      name: JOB_NAMES.SEND_DEADLINE_REMINDERS,
      data: { triggeredBy: 'scheduler' },
    },
    {
      id: 'scheduled-tasks-cron',
      pattern: env.jobs.scheduledTasksCron,
      name: JOB_NAMES.PROCESS_SCHEDULED_TASKS,
      data: { triggeredBy: 'scheduler' },
    },
    {
      id: 'stale-calls-cleanup-cron',
      pattern: '*/2 * * * *',
      name: JOB_NAMES.CLEANUP_STALE_CALLS,
      data: { triggeredBy: 'scheduler' },
    },
  ];

  await Promise.all(
    schedules.map((sched) =>
      schedulerQueue.upsertJobScheduler(
        sched.id,
        { pattern: sched.pattern },
        { name: sched.name, data: sched.data }
      )
    )
  );

  logger.info('BullMQ job schedulers registered', {
    schedulers: schedules.map((s) => `${s.id} (${s.pattern})`),
  });
  return schedules;
};

const formatJobSummary = async (job, queueName) => {
  const state = await job.getState();
  return {
    id: String(job.id),
    queue: queueName,
    name: job.name,
    state,
    progress: job.progress ?? 0,
    attemptsMade: job.attemptsMade ?? 0,
    createdAt: job.timestamp ? new Date(job.timestamp).toISOString() : null,
    processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
    finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
    failedReason: job.failedReason || null,
    result: job.returnvalue || null,
  };
};

export const getQueueMetrics = async () => {
  if (!isQueueEnabled()) {
    return {
      enabled: false,
      queues: [],
      schedulers: [],
      recentJobs: [],
    };
  }

  const queues = [];
  const recentJobs = [];

  for (const queueName of JOB_QUEUE_LIST) {
    const queue = getQueue(queueName);
    const [counts, jobs] = await Promise.all([
      queue.getJobCounts('waiting', 'active', 'completed', 'failed', 'delayed'),
      queue.getJobs(['waiting', 'active', 'completed', 'failed', 'delayed'], 0, 4, false),
    ]);
    queues.push({ name: queueName, counts });
    for (const job of jobs) {
      recentJobs.push(await formatJobSummary(job, queueName));
    }
  }

  recentJobs.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const schedulerQueue = getQueue(JOB_QUEUES.SCHEDULER);
  const schedulers = schedulerQueue ? await schedulerQueue.getJobSchedulers() : [];

  return {
    enabled: true,
    queues,
    schedulers,
    recentJobs: recentJobs.slice(0, 20),
  };
};

export const getJobDetails = async (queueName, jobId) => {
  const queue = getQueue(queueName);
  if (!queue) return null;

  let job = await queue.getJob(String(jobId));
  if (!job) return null;

  const summary = await formatJobSummary(job, queueName);
  if (summary.state === 'completed' && summary.result == null) {
    job = await queue.getJob(String(jobId));
    if (job) {
      return formatJobSummary(job, queueName);
    }
  }
  return summary;
};

export const closeQueues = async () => {
  const instances = [...queueRegistry.values()];
  queueRegistry.clear();
  await Promise.all(instances.map((queue) => queue.close().catch(() => {})));
  if (sharedQueueConnection) {
    const conn = sharedQueueConnection;
    sharedQueueConnection = null;
    await conn.quit().catch(() => conn.disconnect());
  }
};
