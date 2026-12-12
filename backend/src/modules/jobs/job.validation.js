import { JOB_NAMES, JOB_QUEUE_LIST } from '../../constants/index.js';

const MANUAL_TRIGGER_JOBS = [
  JOB_NAMES.SEND_DEADLINE_REMINDERS,
  JOB_NAMES.PROCESS_SCHEDULED_TASKS,
];

export const validateJobLookupParams = (req) => {
  const errors = [];
  const { queue, id } = req.params;

  if (!JOB_QUEUE_LIST.includes(queue)) {
    errors.push({
      field: 'queue',
      message: `Queue must be one of: ${JOB_QUEUE_LIST.join(', ')}`,
    });
  }
  if (!id || !String(id).trim()) {
    errors.push({ field: 'id', message: 'Job ID is required' });
  }

  return errors;
};

export const validateTriggerJob = (req) => {
  const errors = [];
  const { jobName } = req.body || {};

  if (!MANUAL_TRIGGER_JOBS.includes(jobName)) {
    errors.push({
      field: 'jobName',
      message: `jobName must be one of: ${MANUAL_TRIGGER_JOBS.join(', ')}`,
    });
  }

  return errors;
};
