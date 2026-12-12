import crypto from 'crypto';
import {
  cleanupLiveKitRoom,
  createLiveKitRoomToken,
  removeLiveKitParticipant,
} from '../../config/index.js';
import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  HTTP_STATUS,
  JOB_NAMES,
  JOB_QUEUES,
  NOTIFICATION_TYPES,
  USER_ROLES,
  USER_STATUSES,
} from '../../constants/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { emitToUser } from '../../socket/ioRegistry.js';
import { ApiError } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { MEETING_STATUSES } from '../calls/call.constants.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { User } from '../users/user.model.js';
import { Meeting } from './meeting.model.js';

const USER_FIELDS = 'name email role department designation avatarUrl';

const MEETING_POPULATE = [
  { path: 'host', select: USER_FIELDS },
  { path: 'invitedUsers', select: USER_FIELDS },
  { path: 'participants.user', select: USER_FIELDS },
  { path: 'endedBy', select: 'name email' },
];

const generateMeetingCode = () => {
  const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `ERP-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
};

const ensureMeetingAccess = (meeting, user) => {
  if (user.role === USER_ROLES.SUPER_ADMIN) return;
  const uid = String(user._id);
  const hostId = String(meeting.host?._id || meeting.host);
  const isInvited = (meeting.invitedUsers || []).some((u) => String(u._id || u) === uid);
  const isParticipant = (meeting.participants || []).some(
    (p) => String(p.user?._id || p.user) === uid
  );

  if (uid !== hostId && !isInvited && !isParticipant) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'You do not have access to this meeting');
  }
};

const emitMeetingUpdateToAudience = (meeting, event, payload) => {
  const audience = new Set([
    String(meeting.host?._id || meeting.host),
    ...(meeting.invitedUsers || []).map((u) => String(u._id || u)),
    ...(meeting.participants || []).map((p) => String(p.user?._id || p.user)),
  ]);
  for (const uid of audience) {
    emitToUser(uid, event, payload);
  }
};

export const createMeeting = async (
  hostUser,
  { title, description = '', invitedUsers = [], scheduledFor = null }
) => {
  const uniqueInviteIds = [...new Set(invitedUsers.map(String))].filter(
    (id) => id !== String(hostUser._id)
  );

  if (uniqueInviteIds.length > 0) {
    const validCount = await User.countDocuments({
      _id: { $in: uniqueInviteIds },
      status: USER_STATUSES.ACTIVE,
    });
    if (validCount !== uniqueInviteIds.length) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'One or more invited employees are invalid or inactive'
      );
    }
  }

  const scheduledDate = scheduledFor ? new Date(scheduledFor) : null;
  const meetingCode = generateMeetingCode();
  const roomId = `meeting-${crypto.randomUUID()}`;

  const created = await Meeting.create({
    meetingCode,
    roomId,
    title: title.trim(),
    description: description?.trim() || '',
    host: hostUser._id,
    invitedUsers: uniqueInviteIds,
    participants: [],
    status: scheduledDate && scheduledDate > new Date() ? MEETING_STATUSES.SCHEDULED : MEETING_STATUSES.ACTIVE,
    scheduledFor: scheduledDate,
    startedAt: scheduledDate && scheduledDate > new Date() ? null : new Date(),
  });

  const populated = await Meeting.findById(created._id).populate(MEETING_POPULATE).lean();

  const tasksToRun = [
    recordActivity({
      actorId: hostUser._id,
      action: ACTIVITY_ACTIONS.MEETING_CREATED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: populated._id,
      description: `Created group meeting "${populated.title}" (${populated.meetingCode})`,
      metadata: { meetingCode: populated.meetingCode, invitedCount: uniqueInviteIds.length },
    }),
  ];

  if (uniqueInviteIds.length > 0) {
    tasksToRun.push(
      enqueueJob(
        JOB_QUEUES.NOTIFICATIONS,
        JOB_NAMES.TASK_ASSIGNMENT_NOTIFICATION,
        {
          recipientIds: uniqueInviteIds,
          senderId: hostUser._id,
          type: NOTIFICATION_TYPES.MEETING_INVITE,
          title: 'Meeting invitation',
          message: `${hostUser.name} invited you to group meeting "${populated.title}" (${populated.meetingCode}).`,
          entityType: 'meeting',
          entityId: String(populated._id),
          dedupeKey: `meeting-invite:${populated._id}`,
        },
        { fallback: createNotificationsForUsers }
      )
    );
  }

  await Promise.all(tasksToRun);
  emitMeetingUpdateToAudience(populated, 'meeting:invited', { meeting: populated });

  return populated;
};

export const listMeetings = async (currentUser, { page = 1, limit = 15, status, search } = {}) => {
  const filter = {};

  if (currentUser.role !== USER_ROLES.SUPER_ADMIN) {
    filter.$or = [
      { host: currentUser._id },
      { invitedUsers: currentUser._id },
      { 'participants.user': currentUser._id },
    ];
  }

  if (status) filter.status = status;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const searchClause = [{ title: regex }, { meetingCode: regex }, { description: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchClause }];
      delete filter.$or;
    } else {
      filter.$or = searchClause;
    }
  }

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Meeting.find(filter)
      .populate(MEETING_POPULATE)
      .sort({ status: 1, createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Meeting.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const getMeetingById = async (meetingId, currentUser) => {
  const meeting = await Meeting.findById(meetingId).populate(MEETING_POPULATE).lean();
  if (!meeting) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Meeting not found');
  }

  ensureMeetingAccess(meeting, currentUser);
  return meeting;
};

export const joinMeeting = async (meetingId, currentUser) => {
  const meeting = await Meeting.findById(meetingId);
  if (!meeting) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Meeting not found');
  }

  ensureMeetingAccess(meeting, currentUser);

  if (meeting.status === MEETING_STATUSES.ENDED) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This meeting has already ended');
  }

  const isHost =
    String(meeting.host) === String(currentUser._id) ||
    currentUser.role === USER_ROLES.SUPER_ADMIN;

  const livekit = await createLiveKitRoomToken({
    roomName: meeting.roomId,
    identity: currentUser._id,
    name: currentUser.name,
    metadata: { role: currentUser.role, isHost },
    canPublish: true,
    canSubscribe: true,
    isHost,
  });

  const now = new Date();
  if (meeting.status === MEETING_STATUSES.SCHEDULED) {
    meeting.status = MEETING_STATUSES.ACTIVE;
  }
  if (!meeting.startedAt) {
    meeting.startedAt = now;
  }

  const uid = String(currentUser._id);
  const existingIdx = meeting.participants.findIndex((p) => String(p.user) === uid);
  if (existingIdx >= 0) {
    meeting.participants[existingIdx].joinedAt = now;
    meeting.participants[existingIdx].leftAt = null;
    meeting.participants[existingIdx].role = isHost ? 'host' : 'participant';
  } else {
    meeting.participants.push({
      user: currentUser._id,
      role: isHost ? 'host' : 'participant',
      joinedAt: now,
      leftAt: null,
    });
  }

  await meeting.save();
  const populated = await Meeting.findById(meeting._id).populate(MEETING_POPULATE).lean();

  emitMeetingUpdateToAudience(populated, 'meeting:updated', { meeting: populated });
  return { meeting: populated, livekit };
};

export const generateMeetingToken = async (meetingId, currentUser) => {
  const meeting = await Meeting.findById(meetingId).lean();
  if (!meeting) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Meeting not found');
  }

  ensureMeetingAccess(meeting, currentUser);

  if (meeting.status === MEETING_STATUSES.ENDED) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cannot generate token for an ended meeting');
  }

  const isHost =
    String(meeting.host) === String(currentUser._id) ||
    currentUser.role === USER_ROLES.SUPER_ADMIN;

  return createLiveKitRoomToken({
    roomName: meeting.roomId,
    identity: currentUser._id,
    name: currentUser.name,
    metadata: { role: currentUser.role, isHost },
    canPublish: true,
    canSubscribe: true,
    isHost,
  });
};

export const leaveMeeting = async (meetingId, currentUser) => {
  const meeting = await Meeting.findById(meetingId);
  if (!meeting) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Meeting not found');
  }

  ensureMeetingAccess(meeting, currentUser);

  const uid = String(currentUser._id);
  const entry = meeting.participants.find((p) => String(p.user) === uid);
  if (entry && !entry.leftAt) {
    entry.leftAt = new Date();
    await meeting.save();
  }

  void removeLiveKitParticipant(meeting.roomId, currentUser._id);

  const populated = await Meeting.findById(meeting._id).populate(MEETING_POPULATE).lean();
  emitMeetingUpdateToAudience(populated, 'meeting:updated', { meeting: populated });
  return populated;
};

export const endMeetingForAll = async (meetingId, actorUser) => {
  const meeting = await Meeting.findById(meetingId);
  if (!meeting) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Meeting not found');
  }

  const isHost =
    String(meeting.host) === String(actorUser._id) ||
    actorUser.role === USER_ROLES.SUPER_ADMIN;

  if (!isHost) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      'Only the meeting host or Super Admin can end this meeting for everyone'
    );
  }

  if (meeting.status === MEETING_STATUSES.ENDED) {
    return Meeting.findById(meeting._id).populate(MEETING_POPULATE).lean();
  }

  const now = new Date();
  const anchor = meeting.startedAt || meeting.createdAt || now;
  const durationSeconds = Math.max(0, Math.round((now.getTime() - anchor.getTime()) / 1000));

  meeting.status = MEETING_STATUSES.ENDED;
  meeting.endedAt = now;
  meeting.endedBy = actorUser._id;
  meeting.durationSeconds = durationSeconds;
  for (const p of meeting.participants) {
    if (!p.leftAt) p.leftAt = now;
  }

  await meeting.save();
  void cleanupLiveKitRoom(meeting.roomId);

  const populated = await Meeting.findById(meeting._id).populate(MEETING_POPULATE).lean();

  await recordActivity({
    actorId: actorUser._id,
    action: ACTIVITY_ACTIONS.MEETING_ENDED,
    entityType: ACTIVITY_ENTITIES.TASK,
    entityId: populated._id,
    description: `Ended group meeting "${populated.title}" (${populated.meetingCode})`,
    metadata: { durationSeconds },
  });

  emitMeetingUpdateToAudience(populated, 'meeting:ended', { meeting: populated });
  return populated;
};
