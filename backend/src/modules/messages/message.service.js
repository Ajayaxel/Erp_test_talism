import mongoose from 'mongoose';
import { HTTP_STATUS, NOTIFICATION_TYPES, USER_STATUSES } from '../../constants/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { ApiError, cache } from '../../utils/index.js';
import { Notification } from '../notifications/notification.model.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { Call } from '../calls/call.model.js';
import { User } from '../users/user.model.js';
import { Message } from './message.model.js';

const MESSAGE_POPULATE = [
  { path: 'sender', select: 'name email role department avatarUrl' },
  { path: 'recipient', select: 'name email role department avatarUrl' },
];

export const getUnreadTotal = async (userId) =>
  Message.countDocuments({ recipient: userId, readAt: null });

export const listContacts = async (currentUserId) => {
  const userObjId = new mongoose.Types.ObjectId(currentUserId);

  const [users, unreadAgg, lastMsgAgg] = await Promise.all([
    User.find({ _id: { $ne: currentUserId }, status: USER_STATUSES.ACTIVE })
      .select('name email role department avatarUrl')
      .sort({ name: 1 })
      .lean(),
    Message.aggregate([
      { $match: { recipient: userObjId, readAt: null } },
      { $group: { _id: '$sender', count: { $sum: 1 } } },
    ]),
    Message.aggregate([
      { $match: { $or: [{ sender: userObjId }, { recipient: userObjId }] } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            $cond: [{ $eq: ['$sender', userObjId] }, '$recipient', '$sender'],
          },
          text: { $first: '$text' },
          createdAt: { $first: '$createdAt' },
          sender: { $first: '$sender' },
        },
      },
    ]),
  ]);

  const unreadMap = new Map(unreadAgg.map((r) => [String(r._id), r.count]));
  const lastMsgMap = new Map(lastMsgAgg.map((r) => [String(r._id), r]));

  const contacts = users.map((u) => {
    const id = String(u._id);
    const lastMessage = lastMsgMap.get(id) || null;
    return {
      user: u,
      unreadCount: unreadMap.get(id) || 0,
      lastMessage: lastMessage
        ? {
            text: lastMessage.text,
            createdAt: lastMessage.createdAt,
            isFromMe: String(lastMessage.sender) === String(currentUserId),
          }
        : null,
    };
  });

  contacts.sort((a, b) => {
    const aTime = a.lastMessage?.createdAt ? new Date(a.lastMessage.createdAt).getTime() : 0;
    const bTime = b.lastMessage?.createdAt ? new Date(b.lastMessage.createdAt).getTime() : 0;
    if (bTime !== aTime) return bTime - aTime;
    return a.user.name.localeCompare(b.user.name);
  });

  return contacts;
};

export const markConversationRead = async (currentUserId, peerId) => {
  const now = new Date();
  const [msgResult, notifResult] = await Promise.all([
    Message.updateMany(
      { sender: peerId, recipient: currentUserId, readAt: null },
      { $set: { readAt: now } }
    ),
    Notification.updateMany(
      {
        recipient: currentUserId,
        sender: peerId,
        type: NOTIFICATION_TYPES.NEW_MESSAGE,
        isRead: false,
      },
      { $set: { isRead: true, readAt: now } }
    ),
  ]);

  if ((notifResult.modifiedCount || 0) > 0) {
    await cache.del(`notifications:unread:${String(currentUserId)}`);
  }

  return msgResult.modifiedCount || 0;
};

export const getConversation = async (currentUserId, peerId, { page = 1, limit = 50 } = {}) => {
  if (String(currentUserId) === String(peerId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cannot open conversation with yourself');
  }

  const peer = await User.findById(peerId).select('name email role department status avatarUrl').lean();
  if (!peer) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  await markConversationRead(currentUserId, peerId);

  const filter = {
    $or: [
      { sender: currentUserId, recipient: peerId },
      { sender: peerId, recipient: currentUserId },
    ],
  };

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit }, 50, 100);

  const [descItems, total, descCalls] = await Promise.all([
    Message.find(filter)
      .populate(MESSAGE_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Message.countDocuments(filter),
    Call.find({
      $or: [
        { caller: currentUserId, receiver: peerId },
        { caller: peerId, receiver: currentUserId },
      ],
    })
      .populate('caller', 'name email role department designation avatarUrl')
      .populate('receiver', 'name email role department designation avatarUrl')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean(),
  ]);

  return {
    peer,
    items: descItems.reverse(),
    calls: descCalls.reverse(),
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const sendMessage = async (senderId, { recipientId, text }) => {
  if (String(senderId) === String(recipientId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cannot send a message to yourself');
  }

  const recipient = await User.findById(recipientId).select('status').lean();
  if (!recipient || recipient.status !== USER_STATUSES.ACTIVE) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Recipient account not found or inactive');
  }

  const created = await Message.create({
    sender: senderId,
    recipient: recipientId,
    text: text.trim(),
  });

  const populated = await Message.findById(created._id).populate(MESSAGE_POPULATE).lean();
  const preview =
    populated.text.length > 100 ? `${populated.text.slice(0, 97)}...` : populated.text;

  await createNotificationsForUsers({
    recipientIds: [recipientId],
    senderId,
    type: NOTIFICATION_TYPES.NEW_MESSAGE,
    title: `New message from ${populated.sender?.name || 'Teammate'}`,
    message: preview,
    entityType: 'message',
    entityId: populated._id,
  });

  return populated;
};
