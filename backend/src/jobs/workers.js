import { Worker } from 'bullmq';
import { env } from '../config/index.js';
import { JOB_NAMES, JOB_QUEUES } from '../constants/index.js';
import {
  processDeadlineRemindersJob,
  processTaskAssignmentNotificationJob,
} from '../modules/notifications/notification.jobs.js';
import { processReportExportJob } from '../modules/reports/report.jobs.js';
import { processScheduledTasksJob } from '../modules/tasks/task.jobs.js';
import {
  processBulkUserImportJob,
  processWelcomeEmailJob,
} from '../modules/users/user.jobs.js';
import { processCallCleanupJob } from '../workers/call.cleanup.worker.js';
import { logger } from '../utils/logger.js';
import { createBullConnection, isQueueEnabled } from './connection.js';
import { closeQueues, registerScheduledJobs } from './queues.js';

const QUEUE_PREFIX = 'erp:bullmq';
const workerEntries = [];

const JOB_PROCESSORS = {
  [JOB_QUEUES.EMAILS]: {
    [JOB_NAMES.SEND_WELCOME_EMAIL]: processWelcomeEmailJob,
  },
  [JOB_QUEUES.NOTIFICATIONS]: {
    [JOB_NAMES.TASK_ASSIGNMENT_NOTIFICATION]: processTaskAssignmentNotificationJob,
  },
  [JOB_QUEUES.REPORTS]: {
    [JOB_NAMES.GENERATE_REPORT_EXPORT]: processReportExportJob,
  },
  [JOB_QUEUES.USERS]: {
    [JOB_NAMES.BULK_USER_IMPORT]: processBulkUserImportJob,
  },
  [JOB_QUEUES.SCHEDULER]: {
    [JOB_NAMES.SEND_DEADLINE_REMINDERS]: processDeadlineRemindersJob,
    [JOB_NAMES.PROCESS_SCHEDULED_TASKS]: processScheduledTasksJob,
    [JOB_NAMES.CLEANUP_STALE_CALLS]: processCallCleanupJob,
  },
};

const createWorkerForQueue = (queueName) => {
  const handlers = JOB_PROCESSORS[queueName];
  const connection = createBullConnection(`worker:${queueName}`);
  const concurrency =
    queueName === JOB_QUEUES.REPORTS || queueName === JOB_QUEUES.USERS
      ? 2
      : env.jobs.concurrency;

  const worker = new Worker(
    queueName,
    async (job) => {
      const handler = handlers?.[job.name];
      if (!handler) {
        throw new Error(`No handler registered for job "${job.name}" on queue "${queueName}"`);
      }
      return handler(job);
    },
    {
      connection,
      prefix: QUEUE_PREFIX,
      concurrency,
    }
  );

  worker.on('completed', (job) => {
    logger.info('BullMQ job completed', {
      queue: queueName,
      name: job.name,
      jobId: String(job.id),
    });
  });

  worker.on('failed', (job, err) => {
    logger.error('BullMQ job failed', {
      queue: queueName,
      name: job?.name,
      jobId: job ? String(job.id) : null,
      error: err.message,
    });
  });

  worker.on('error', (err) => {
    logger.warn('BullMQ worker warning', { queue: queueName, error: err.message });
  });

  return { worker, connection };
};

export const initBackgroundJobs = async () => {
  if (!isQueueEnabled()) {
    logger.warn('Redis unavailable; BullMQ workers not started (inline fallback active)');
    return { enabled: false, workersCount: 0 };
  }

  if (workerEntries.length > 0) {
    return { enabled: true, workersCount: workerEntries.length };
  }

  for (const queueName of Object.keys(JOB_PROCESSORS)) {
    workerEntries.push(createWorkerForQueue(queueName));
  }

  await Promise.all(workerEntries.map(({ worker }) => worker.waitUntilReady()));
  await registerScheduledJobs();

  logger.info(`BullMQ initialized (${workerEntries.length} workers active)`);
  return { enabled: true, workersCount: workerEntries.length };
};

export const closeBackgroundJobs = async () => {
  const entries = workerEntries.splice(0, workerEntries.length);
  await Promise.all(
    entries.map(async ({ worker, connection }) => {
      await worker.close().catch(() => {});
      await connection.quit().catch(() => connection.disconnect());
    })
  );
  await closeQueues();
  if (entries.length > 0) {
    logger.info('BullMQ workers & queues closed gracefully');
  }
};
