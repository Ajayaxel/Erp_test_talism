import crypto from 'crypto';
import { cleanupLiveKitRoom, createLiveKitRoomToken } from '../../config/index.js';
import {
  HTTP_STATUS,
  JOB_NAMES,
  JOB_QUEUES,
  NOTIFICATION_TYPES,
  USER_STATUSES,
} from '../../constants/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { emitToUser } from '../../socket/ioRegistry.js';
import { ApiError } from '../../utils/index.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { User } from '../users/user.model.js';
import {
  ACTIVE_CALL_STATUSES,
  CALL_RING_TIMEOUT_SECONDS,
  CALL_STATUSES,
} from './call.constants.js';
import { Call } from './call.model.js';

const USER_SUMMARY_FIELDS = 'name email role department designation avatarUrl';

const CALL_POPULATE = [
  { path: 'caller', select: USER_SUMMARY_FIELDS },
  { path: 'receiver', select: USER_SUMMARY_FIELDS },
  { path: 'endedBy', select: 'name email' },
];

const ensureCallParticipant = (call, userId) => {
  const uid = String(userId);
  const callerId = String(call.caller?._id || call.caller);
  const receiverId = String(call.receiver?._id || call.receiver);

  if (uid !== callerId && uid !== receiverId) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'You are not authorized to access this call');
  }
};

const notifyMissedCallAsync = (call) => {
  const receiverId = String(call.receiver?._id || call.receiver);
  const callerId = String(call.caller?._id || call.caller);
  const callerName = call.caller?.name || 'Teammate';

  void enqueueJob(
    JOB_QUEUES.NOTIFICATIONS,
    JOB_NAMES.TASK_ASSIGNMENT_NOTIFICATION,
    {
      recipientIds: [receiverId],
      senderId: callerId,
      type: NOTIFICATION_TYPES.CALL_MISSED,
      title: `Missed ${call.callType} call`,
      message: `You missed a ${call.callType} call from ${callerName}.`,
      entityType: 'call',
      entityId: String(call._id),
      dedupeKey: `call-missed:${call._id}`,
    },
    { fallback: createNotificationsForUsers }
  );
};

export const expireStaleRingingCalls = async () => {
  const cutoff = new Date(Date.now() - CALL_RING_TIMEOUT_SECONDS * 1000);
  const staleCalls = await Call.find({
    status: CALL_STATUSES.RINGING,
    initiatedAt: { $lte: cutoff },
  })
    .populate(CALL_POPULATE)
    .lean();

  if (staleCalls.length === 0) return 0;

  let expiredCount = 0;

  for (const stale of staleCalls) {
    const updated = await Call.findOneAndUpdate(
      { _id: stale._id, status: CALL_STATUSES.RINGING },
      {
        $set: {
          status: CALL_STATUSES.MISSED,
          endedAt: new Date(),
          endReason: 'No answer (ring timeout)',
        },
      },
      { new: true }
    )
      .populate(CALL_POPULATE)
      .lean();

    if (updated) {
      expiredCount += 1;
      const payload = { call: updated };
      emitToUser(updated.caller._id, 'call:missed', payload);
      emitToUser(updated.receiver._id, 'call:missed', payload);
      notifyMissedCallAsync(updated);
    }
  }

  return expiredCount;
};

export const markCallAsMissed = async (callId) => {
  const updated = await Call.findOneAndUpdate(
    { _id: callId, status: CALL_STATUSES.RINGING },
    {
      $set: {
        status: CALL_STATUSES.MISSED,
        endedAt: new Date(),
        endReason: 'No answer (ring timeout)',
      },
    },
    { new: true }
  )
    .populate(CALL_POPULATE)
    .lean();

  if (!updated) return null;

  const payload = { call: updated };
  emitToUser(updated.caller._id, 'call:missed', payload);
  emitToUser(updated.receiver._id, 'call:missed', payload);
  notifyMissedCallAsync(updated);
  return updated;
};

export const listDirectory = async (currentUserId, { search = '' } = {}) => {
  await expireStaleRingingCalls();

  const userFilter = {
    _id: { $ne: currentUserId },
    status: USER_STATUSES.ACTIVE,
  };

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    userFilter.$or = [
      { name: regex },
      { email: regex },
      { department: regex },
      { designation: regex },
    ];
  }

  const [users, activeCalls] = await Promise.all([
    User.find(userFilter).select(USER_SUMMARY_FIELDS).sort({ name: 1 }).lean(),
    Call.find({ status: { $in: ACTIVE_CALL_STATUSES } })
      .select('caller receiver')
      .lean(),
  ]);

  const busyIds = new Set();
  for (const c of activeCalls) {
    busyIds.add(String(c.caller));
    busyIds.add(String(c.receiver));
  }

  return users.map((u) => ({
    ...u,
    isBusy: busyIds.has(String(u._id)),
  }));
};

export const initiateCall = async (callerUser, { receiverId, callType }) => {
  if (String(callerUser._id) === String(receiverId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot call yourself');
  }

  await expireStaleRingingCalls();

  const receiver = await User.findById(receiverId).select(`${USER_SUMMARY_FIELDS} status`).lean();
  if (!receiver || receiver.status !== USER_STATUSES.ACTIVE) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Recipient employee not found or inactive');
  }

  const [callerBusy, receiverBusy] = await Promise.all([
    Call.findOne({
      participants: callerUser._id,
      status: { $in: ACTIVE_CALL_STATUSES },
    }).lean(),
    Call.findOne({
      participants: receiverId,
      status: { $in: ACTIVE_CALL_STATUSES },
    }).lean(),
  ]);

  if (callerBusy) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'You already have an active or ringing call in progress'
    );
  }

  const roomId = `call-${crypto.randomUUID()}`;

  if (receiverBusy) {
    const busyRecord = await Call.create({
      roomId,
      caller: callerUser._id,
      receiver: receiver._id,
      participants: [callerUser._id, receiver._id],
      callType,
      status: CALL_STATUSES.BUSY,
      initiatedAt: new Date(),
      endedAt: new Date(),
      endReason: 'Recipient is currently in another call',
    });

    const populatedBusy = await Call.findById(busyRecord._id).populate(CALL_POPULATE).lean();
    emitToUser(callerUser._id, 'call:busy', { call: populatedBusy });
    return { call: populatedBusy, busy: true, livekit: null };
  }

  // Validate LiveKit & mint caller's token before persisting ringing call
  const livekit = await createLiveKitRoomToken({
    roomName: roomId,
    identity: callerUser._id,
    name: callerUser.name,
    metadata: { role: callerUser.role, callType },
    canPublish: true,
    canSubscribe: true,
  });

  const created = await Call.create({
    roomId,
    caller: callerUser._id,
    receiver: receiver._id,
    participants: [callerUser._id, receiver._id],
    callType,
    status: CALL_STATUSES.RINGING,
    initiatedAt: new Date(),
  });

  const populated = await Call.findById(created._id).populate(CALL_POPULATE).lean();

  emitToUser(receiver._id, 'call:incoming', { call: populated });

  // Schedule BullMQ ring timeout so unanswered calls transition cleanly to missed
  await enqueueJob(
    JOB_QUEUES.SCHEDULER,
    JOB_NAMES.CLEANUP_STALE_CALLS,
    { callId: String(populated._id) },
    {
      delay: CALL_RING_TIMEOUT_SECONDS * 1000,
      jobId: `call-timeout-${populated._id}`,
      fallback: () => {
        const timer = setTimeout(() => {
          markCallAsMissed(populated._id).catch(() => {});
        }, CALL_RING_TIMEOUT_SECONDS * 1000);
        timer.unref?.();
      },
    }
  );

  return { call: populated, busy: false, livekit };
};

export const acceptCall = async (callId, receiverUser) => {
  const call = await Call.findById(callId).lean();
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }

  if (String(call.receiver) !== String(receiverUser._id)) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Only the called participant can accept this call');
  }

  if (call.status !== CALL_STATUSES.RINGING) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Cannot accept call because it is already ${call.status}`
    );
  }

  const receiverLiveKit = await createLiveKitRoomToken({
    roomName: call.roomId,
    identity: receiverUser._id,
    name: receiverUser.name,
    metadata: { role: receiverUser.role, callType: call.callType },
    canPublish: true,
    canSubscribe: true,
  });

  const updated = await Call.findOneAndUpdate(
    {
      _id: callId,
      receiver: receiverUser._id,
      status: CALL_STATUSES.RINGING,
    },
    {
      $set: {
        status: CALL_STATUSES.ONGOING,
        answeredAt: new Date(),
      },
    },
    { new: true }
  )
    .populate(CALL_POPULATE)
    .lean();

  if (!updated) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'Call state changed before acceptance completed');
  }

  emitToUser(updated.caller._id, 'call:accepted', { call: updated });
  emitToUser(updated.receiver._id, 'call:accepted', { call: updated });

  return { call: updated, livekit: receiverLiveKit };
};

export const rejectCall = async (callId, actorUser, reason = 'Declined by recipient') => {
  const call = await Call.findById(callId).lean();
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }

  if (String(call.receiver) !== String(actorUser._id)) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Only the recipient can reject an incoming call');
  }

  if (call.status !== CALL_STATUSES.RINGING) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      `Call can no longer be rejected (${call.status})`
    );
  }

  const updated = await Call.findOneAndUpdate(
    {
      _id: callId,
      receiver: actorUser._id,
      status: CALL_STATUSES.RINGING,
    },
    {
      $set: {
        status: CALL_STATUSES.REJECTED,
        endedAt: new Date(),
        endedBy: actorUser._id,
        endReason: reason?.trim() || 'Declined by recipient',
      },
    },
    { new: true }
  )
    .populate(CALL_POPULATE)
    .lean();

  if (!updated) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'Call state changed before rejection completed');
  }

  emitToUser(updated.caller._id, 'call:rejected', { call: updated });
  emitToUser(updated.receiver._id, 'call:rejected', { call: updated });

  return updated;
};

export const endCall = async (callId, actorUser, { reason } = {}) => {
  const call = await Call.findById(callId).lean();
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }

  ensureCallParticipant(call, actorUser._id);

  if (!ACTIVE_CALL_STATUSES.includes(call.status)) {
    return Call.findById(callId).populate(CALL_POPULATE).lean();
  }

  const now = new Date();
  let nextStatus = CALL_STATUSES.COMPLETED;
  let durationSeconds = 0;
  let defaultReason = 'Call ended';

  if (call.status === CALL_STATUSES.RINGING) {
    const isCaller = String(call.caller) === String(actorUser._id);
    nextStatus = isCaller ? CALL_STATUSES.CANCELLED : CALL_STATUSES.REJECTED;
    defaultReason = isCaller ? 'Cancelled by caller' : 'Declined by recipient';
  } else {
    const anchor = call.answeredAt ? new Date(call.answeredAt) : new Date(call.initiatedAt);
    durationSeconds = Math.max(1, Math.round((now.getTime() - anchor.getTime()) / 1000));
  }

  const updated = await Call.findOneAndUpdate(
    {
      _id: callId,
      status: { $in: ACTIVE_CALL_STATUSES },
    },
    {
      $set: {
        status: nextStatus,
        endedAt: now,
        durationSeconds,
        endedBy: actorUser._id,
        endReason: reason?.trim() || defaultReason,
      },
    },
    { new: true }
  )
    .populate(CALL_POPULATE)
    .lean();

  if (!updated) {
    return Call.findById(callId).populate(CALL_POPULATE).lean();
  }

  if (nextStatus === CALL_STATUSES.COMPLETED) {
    void cleanupLiveKitRoom(updated.roomId);
  }

  emitToUser(updated.caller._id, 'call:ended', { call: updated });
  emitToUser(updated.receiver._id, 'call:ended', { call: updated });

  return updated;
};

export const generateCallToken = async (callId, actorUser) => {
  const call = await Call.findById(callId).lean();
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }

  ensureCallParticipant(call, actorUser._id);

  if (!ACTIVE_CALL_STATUSES.includes(call.status)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, `Cannot join an inactive call (${call.status})`);
  }

  if (call.status === CALL_STATUSES.RINGING && String(call.caller) !== String(actorUser._id)) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Accept the call before requesting a room token');
  }

  return createLiveKitRoomToken({
    roomName: call.roomId,
    identity: actorUser._id,
    name: actorUser.name,
    metadata: { role: actorUser.role, callType: call.callType },
    canPublish: true,
    canSubscribe: true,
  });
};

export const getCallHistory = async (userId, { page = 1, limit = 15, callType, status, search } = {}) => {
  await expireStaleRingingCalls();

  const filter = {
    participants: userId,
  };

  if (callType) filter.callType = callType;
  if (status) filter.status = status;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const matchedUsers = await User.find({
      $or: [{ name: regex }, { email: regex }, { department: regex }],
    })
      .select('_id')
      .lean();
    const matchedIds = matchedUsers.map((u) => u._id);
    filter.$or = [
      { caller: { $in: matchedIds } },
      { receiver: { $in: matchedIds } },
    ];
  }

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Call.find(filter)
      .populate(CALL_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Call.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const getMissedCalls = async (userId, { page = 1, limit = 15 } = {}) => {
  await expireStaleRingingCalls();

  const filter = {
    receiver: userId,
    status: CALL_STATUSES.MISSED,
  };

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Call.find(filter)
      .populate(CALL_POPULATE)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Call.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const getCallById = async (callId, userId) => {
  const call = await Call.findById(callId).populate(CALL_POPULATE).lean();
  if (!call) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Call record not found');
  }

  ensureCallParticipant(call, userId);
  return call;
};
