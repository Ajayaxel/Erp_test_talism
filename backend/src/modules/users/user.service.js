import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  HTTP_STATUS,
  JOB_NAMES,
  JOB_QUEUES,
  NOTIFICATION_TYPES,
  USER_STATUSES,
} from '../../constants/index.js';
import { withTransaction } from '../../database/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { removeUploadedFile } from '../../middlewares/index.js';
import {
  ApiError,
  cache,
  generateTemporaryPassword,
  hashPassword,
} from '../../utils/index.js';
import { processBulkUserImportJob, sendWelcomeEmailDirect } from './user.jobs.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { Attendance } from '../attendance/attendance.model.js';
import { Leave } from '../attendance/leave.model.js';
import { Message } from '../messages/message.model.js';
import { Notification } from '../notifications/notification.model.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { Task } from '../tasks/task.model.js';
import { User } from './user.model.js';

const SORT_FIELDS = new Set(['createdAt', 'name', 'email', 'role', 'status', 'department']);

export const listUsers = async ({
  page = 1,
  limit = 20,
  role,
  status,
  search,
  sortBy = 'createdAt',
  sortOrder = 'desc',
} = {}) => {
  const filter = {};
  if (role) filter.role = role;
  if (status) filter.status = status;
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { department: regex }];
  }

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });
  const sortField = SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const createUser = async (payload, actorId = null) => {
  const temporaryPassword = generateTemporaryPassword(12);
  const hashedPassword = await hashPassword(temporaryPassword);

  const user = await User.create({
    name: payload.name.trim(),
    email: payload.email.trim().toLowerCase(),
    password: hashedPassword,
    role: payload.role,
    department: payload.department?.trim() || 'Operations',
    status: payload.status || USER_STATUSES.ACTIVE,
    mustChangePassword: true,
  });

  const [, , emailJob] = await Promise.all([
    recordActivity({
      actorId: actorId || user._id,
      action: ACTIVITY_ACTIONS.USER_CREATED,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: user._id,
      description: `Created user account for ${user.name} (${user.email})`,
      metadata: { role: user.role, department: user.department },
    }),
    cache.delByPrefix('dashboard:'),
    enqueueJob(
      JOB_QUEUES.EMAILS,
      JOB_NAMES.SEND_WELCOME_EMAIL,
      {
        userId: String(user._id),
        name: user.name,
        email: user.email,
        department: user.department,
        role: user.role,
      },
      { fallback: sendWelcomeEmailDirect }
    ),
  ]);

  return {
    user: user.toJSON(),
    temporaryPassword,
    welcomeEmailJob: emailJob,
  };
};

export const enqueueBulkUserImport = async (rows, actorId) =>
  enqueueJob(
    JOB_QUEUES.USERS,
    JOB_NAMES.BULK_USER_IMPORT,
    { rows, actorId },
    { fallback: () => processBulkUserImportJob({ data: { rows, actorId } }) }
  );

export const getUserById = async (id) => {
  const [user, assignedTasks] = await Promise.all([
    User.findById(id).lean(),
    Task.find({ assignedTo: id })
      .populate('assignedBy', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  return {
    user,
    assignedTasks,
  };
};

export const updateUserById = async (id, payload, requesterId) => {
  const updates = {};
  if (payload.name !== undefined) updates.name = payload.name.trim();
  if (payload.email !== undefined) updates.email = payload.email.trim().toLowerCase();
  if (payload.department !== undefined) updates.department = payload.department.trim();
  if (payload.role !== undefined) updates.role = payload.role;
  if (payload.status !== undefined) {
    if (String(id) === String(requesterId) && payload.status === USER_STATUSES.INACTIVE) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot deactivate your own account');
    }
    updates.status = payload.status;
  }

  const user = await User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  await Promise.all([
    recordActivity({
      actorId: requesterId,
      action: ACTIVITY_ACTIONS.USER_UPDATED,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: user._id,
      description: `Updated user details for ${user.name}`,
      metadata: updates,
    }),
    cache.delByPrefix('dashboard:'),
  ]);

  return user;
};

export const updateUserStatus = async (id, status, requesterId) => {
  if (String(id) === String(requesterId) && status === USER_STATUSES.INACTIVE) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot deactivate your own account');
  }

  const user = await User.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  ).lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  await Promise.all([
    recordActivity({
      actorId: requesterId,
      action: ACTIVITY_ACTIONS.USER_STATUS_CHANGED,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: user._id,
      description: `${status === USER_STATUSES.ACTIVE ? 'Activated' : 'Deactivated'} user ${user.name}`,
      metadata: { status },
    }),
    cache.delByPrefix('dashboard:'),
  ]);

  return user;
};

export const resetUserPassword = async (id, actorId = null) => {
  const temporaryPassword = generateTemporaryPassword(12);
  const hashedPassword = await hashPassword(temporaryPassword);

  const user = await User.findByIdAndUpdate(
    id,
    { password: hashedPassword, mustChangePassword: true },
    { new: true }
  ).lean();

  if (!user) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
  }

  await Promise.all([
    recordActivity({
      actorId: actorId || user._id,
      action: ACTIVITY_ACTIONS.PASSWORD_RESET,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: user._id,
      description: `Reset temporary password for ${user.name}`,
    }),
    createNotificationsForUsers({
      recipientIds: [user._id],
      senderId: actorId,
      type: NOTIFICATION_TYPES.PASSWORD_RESET,
      title: 'Password reset by admin',
      message: 'Your account password was reset by Super Admin. Please update it on your next sign-in.',
      entityType: 'user',
      entityId: user._id,
    }),
  ]);

  return {
    user,
    temporaryPassword,
  };
};

export const deleteUserById = async (id, requesterId) => {
  if (String(id) === String(requesterId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot delete your own account');
  }

  const deletedUser = await withTransaction(async (session) => {
    const user = await User.findByIdAndDelete(id).session(session).lean();
    if (!user) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'User not found');
    }

    await Task.deleteMany({
      assignedTo: id,
      'assignedTo.1': { $exists: false },
    }).session(session);
    await Task.updateMany(
      { assignedTo: id },
      { $pull: { assignedTo: id } }
    ).session(session);
    await Attendance.deleteMany({ user: id }).session(session);
    await Leave.deleteMany({ user: id }).session(session);
    await Message.deleteMany({ $or: [{ sender: id }, { recipient: id }] }).session(session);
    await Notification.deleteMany({ $or: [{ recipient: id }, { sender: id }] }).session(session);

    return user;
  });

  if (deletedUser.avatarUrl) {
    removeUploadedFile(deletedUser.avatarUrl);
  }

  await Promise.all([
    recordActivity({
      actorId: requesterId,
      action: ACTIVITY_ACTIONS.USER_DELETED,
      entityType: ACTIVITY_ENTITIES.USER,
      entityId: deletedUser._id,
      description: `Deleted user account ${deletedUser.name} (${deletedUser.email})`,
    }),
    cache.delByPrefix('dashboard:'),
  ]);

  return deletedUser;
};
