import { Router } from 'express';
import { activityLogRoutes } from '../modules/activityLogs/index.js';
import { attendanceRoutes } from '../modules/attendance/index.js';
import { authRoutes } from '../modules/auth/index.js';
import { callRoutes } from '../modules/calls/index.js';
import { dashboardRoutes } from '../modules/dashboard/index.js';
import { healthRoutes } from '../modules/health/index.js';
import { jobRoutes } from '../modules/jobs/index.js';
import { meetingRoutes } from '../modules/meetings/index.js';
import { messageRoutes } from '../modules/messages/index.js';
import { notificationRoutes } from '../modules/notifications/index.js';
import { reportRoutes } from '../modules/reports/index.js';
import { settingsRoutes } from '../modules/settings/index.js';
import { taskRoutes } from '../modules/tasks/index.js';
import { userRoutes } from '../modules/users/index.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/tasks', taskRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/messages', messageRoutes);
router.use('/notifications', notificationRoutes);
router.use('/reports', reportRoutes);
router.use('/activity-logs', activityLogRoutes);
router.use('/settings', settingsRoutes);
router.use('/jobs', jobRoutes);
router.use('/calls', callRoutes);
router.use('/meetings', meetingRoutes);

export default router;
