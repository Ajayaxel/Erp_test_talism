import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as notificationController from './notification.controller.js';
import {
  validateAnnouncement,
  validateListNotificationsQuery,
  validateNotificationIdParam,
} from './notification.validation.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  validate(validateListNotificationsQuery),
  notificationController.getMyNotifications
);
router.get(
  '/team',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateListNotificationsQuery),
  notificationController.getTeamNotifications
);
router.get('/unread-count', notificationController.getUnreadCount);
router.patch('/read-all', notificationController.markAllRead);
router.patch(
  '/:id/read',
  validate(validateNotificationIdParam),
  notificationController.markRead
);
router.delete(
  '/:id',
  validate(validateNotificationIdParam),
  notificationController.deleteNotification
);

router.post(
  '/announcements',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateAnnouncement),
  notificationController.sendAnnouncement
);
router.post(
  '/sync-reminders',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  notificationController.syncReminders
);

export default router;
