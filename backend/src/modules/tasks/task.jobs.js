import fs from 'fs';
import path from 'path';
import { TASK_STATUSES } from '../../constants/index.js';
import { ensureUploadSubdir } from '../../middlewares/index.js';
import { cache } from '../../utils/index.js';
import { Task } from './task.model.js';

const REPORT_RETENTION_MS = 24 * 60 * 60 * 1000;

export const processScheduledTasksJob = async (job) => {
  await job.updateProgress?.(20);

  // 1. Reconcile legacy completed tasks so progress aligns cleanly with status
  const reconcileResult = await Task.updateMany(
    { status: TASK_STATUSES.COMPLETED, progress: { $lt: 100 } },
    { $set: { progress: 100 } }
  );

  await job.updateProgress?.(60);

  // 2. Clean expired background report exports older than 24 hours
  const reportsDir = ensureUploadSubdir('reports');
  const now = Date.now();
  let cleanedReportFiles = 0;

  for (const file of fs.readdirSync(reportsDir)) {
    const filePath = path.join(reportsDir, file);
    const stat = fs.statSync(filePath);
    if (now - stat.mtimeMs > REPORT_RETENTION_MS) {
      fs.unlinkSync(filePath);
      cleanedReportFiles += 1;
    }
  }

  if ((reconcileResult.modifiedCount || 0) > 0) {
    await cache.delByPrefix('dashboard:');
  }

  await job.updateProgress?.(100);
  return {
    reconciledCompletedTasks: reconcileResult.modifiedCount || 0,
    cleanedReportFiles,
    processedAt: new Date().toISOString(),
  };
};
