import {
  expireStaleRingingCalls,
  markCallAsMissed,
} from '../modules/calls/call.service.js';

export const processCallCleanupJob = async (job) => {
  const { callId } = job.data || {};
  await job.updateProgress?.(20);

  let missedCall = null;
  if (callId) {
    missedCall = await markCallAsMissed(callId);
  }

  const expiredCount = await expireStaleRingingCalls();
  await job.updateProgress?.(100);

  return {
    checkedCallId: callId || null,
    markedMissed: Boolean(missedCall),
    expiredCount,
    cleanedAt: new Date().toISOString(),
  };
};
