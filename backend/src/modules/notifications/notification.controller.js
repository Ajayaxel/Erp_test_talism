import { HTTP_STATUS } from '../../constants/index.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as notificationService from './notification.service.js';

export const getMyNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listMyNotifications(req.user._id, req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Notifications fetched successfully'));
});

export const getTeamNotifications = asyncHandler(async (req, res) => {
  const data = await notificationService.listAllTeamNotifications(req.query);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Team notifications fetched successfully'));
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await notificationService.getUnreadCount(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, { unreadCount }, 'Unread count fetched'));
});

export const markRead = asyncHandler(async (req, res) => {
  const item = await notificationService.markNotificationRead(req.user._id, req.params.id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, item, 'Notification marked as read'));
});

export const markAllRead = asyncHandler(async (req, res) => {
  const updated = await notificationService.markAllNotificationsRead(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, { updated }, 'All notifications marked as read'));
});

export const deleteNotification = asyncHandler(async (req, res) => {
  await notificationService.deleteMyNotification(req.user._id, req.params.id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, null, 'Notification deleted'));
});

export const sendAnnouncement = asyncHandler(async (req, res) => {
  const result = await notificationService.sendAdminAnnouncement(req.body, req.user._id);
  res
    .status(HTTP_STATUS.CREATED)
    .json(
      new ApiResponse(
        HTTP_STATUS.CREATED,
        result,
        `Announcement sent to ${result.sentCount} users`
      )
    );
});

export const syncReminders = asyncHandler(async (_req, res) => {
  const result = await notificationService.syncTaskDeadlineAndOverdueNotifications(true);
  res
    .status(HTTP_STATUS.OK)
    .json(
      new ApiResponse(
        HTTP_STATUS.OK,
        result,
        `Synced reminders (${result.createdCount} notifications generated)`
      )
    );
});
