import { HTTP_STATUS } from '../../constants/index.js';
import { emitToUser } from '../../socket/ioRegistry.js';
import { ApiResponse, asyncHandler } from '../../utils/index.js';
import * as messageService from './message.service.js';

export const getContacts = asyncHandler(async (req, res) => {
  const contacts = await messageService.listContacts(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, contacts, 'Contacts fetched successfully'));
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await messageService.getUnreadTotal(req.user._id);
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, { unreadCount: count }, 'Unread count fetched'));
});

export const getConversation = asyncHandler(async (req, res) => {
  const data = await messageService.getConversation(req.user._id, req.params.peerId, req.query);
  emitToUser(req.params.peerId, 'message:read', { byUserId: String(req.user._id) });
  emitToUser(req.user._id, 'notification:sync', {});

  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, data, 'Conversation fetched successfully'));
});

export const markAsRead = asyncHandler(async (req, res) => {
  const modified = await messageService.markConversationRead(req.user._id, req.params.peerId);
  if (modified > 0) {
    emitToUser(req.params.peerId, 'message:read', { byUserId: String(req.user._id) });
  }
  emitToUser(req.user._id, 'notification:sync', {});
  res
    .status(HTTP_STATUS.OK)
    .json(new ApiResponse(HTTP_STATUS.OK, { updated: modified }, 'Conversation marked read'));
});

export const sendMessage = asyncHandler(async (req, res) => {
  const message = await messageService.sendMessage(req.user._id, req.body);

  emitToUser(req.body.recipientId, 'message:new', message);
  emitToUser(req.user._id, 'message:new', message);

  res
    .status(HTTP_STATUS.CREATED)
    .json(new ApiResponse(HTTP_STATUS.CREATED, message, 'Message sent'));
});
