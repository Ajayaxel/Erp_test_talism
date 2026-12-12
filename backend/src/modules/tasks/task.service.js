import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  HTTP_STATUS,
  JOB_NAMES,
  JOB_QUEUES,
  NOTIFICATION_TYPES,
  TASK_REVIEW_STATUSES,
  TASK_STATUSES,
  USER_ROLES,
} from '../../constants/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { enqueueJob } from '../../jobs/queues.js';
import { removeUploadedFile } from '../../middlewares/index.js';
import { ApiError, cache } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { createNotificationsForUsers } from '../notifications/notification.service.js';
import { User } from '../users/user.model.js';
import { Task } from './task.model.js';

const TASK_POPULATE = [
  { path: 'assignedTo', select: 'name email department designation avatarUrl role status' },
  { path: 'assignedBy', select: 'name email designation avatarUrl' },
  { path: 'reviewedBy', select: 'name email role avatarUrl' },
  { path: 'comments.author', select: 'name email role avatarUrl' },
  { path: 'attachments.uploadedBy', select: 'name email role avatarUrl' },
];

const SORT_FIELDS = new Set(['createdAt', 'updatedAt', 'dueDate', 'priority', 'status', 'title']);

const verifyAssigneesExist = async (assignedTo) => {
  const uniqueIds = [...new Set(assignedTo.map(String))];
  const count = await User.countDocuments({
    _id: { $in: uniqueIds },
    role: USER_ROLES.USER,
  });
  if (count !== uniqueIds.length) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'One or more assigned users are invalid or not standard user accounts'
    );
  }
  return uniqueIds;
};

const ensureTaskAccess = (task, requester) => {
  if (requester.role === USER_ROLES.SUPER_ADMIN) return;

  const isAssigned = task.assignedTo.some(
    (assignee) => String(assignee._id || assignee) === String(requester._id)
  );
  if (!isAssigned) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'You do not have access to this task');
  }
};

const buildTaskFilter = ({ status, priority, assignedTo, reviewStatus, search } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (reviewStatus) filter.reviewStatus = reviewStatus;
  if (priority) filter.priority = priority;
  if (assignedTo) filter.assignedTo = assignedTo;
  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }
  return filter;
};

const queryTasks = async (filter, { page, limit, sortBy = 'createdAt', sortOrder = 'desc' } = {}) => {
  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });
  const sortField = SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';
  const sortDir = sortOrder === 'asc' ? 1 : -1;

  const [items, total] = await Promise.all([
    Task.find(filter)
      .populate(TASK_POPULATE)
      .sort({ [sortField]: sortDir })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Task.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const listTasks = async (query = {}) => {
  const filter = buildTaskFilter(query);
  return queryTasks(filter, query);
};

export const listUserTasks = async (userId, query = {}) => {
  const filter = buildTaskFilter({ ...query, assignedTo: userId });
  return queryTasks(filter, query);
};

export const createTask = async (payload, adminId) => {
  const uniqueAssignees = await verifyAssigneesExist(payload.assignedTo);

  const created = await Task.create({
    title: payload.title.trim(),
    description: payload.description?.trim() || '',
    assignedTo: uniqueAssignees,
    assignedBy: adminId,
    priority: payload.priority,
    status: payload.status,
    startDate: payload.startDate || null,
    dueDate: payload.dueDate || null,
  });

  const populated = await Task.findById(created._id).populate(TASK_POPULATE).lean();
  const assigneeNames = (populated.assignedTo || []).map((u) => u.name).join(', ');

  await Promise.all([
    recordActivity({
      actorId: adminId,
      action: ACTIVITY_ACTIONS.TASK_CREATED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: populated._id,
      description: `Assigned task "${populated.title}" to ${assigneeNames}`,
      metadata: { priority: populated.priority, assignees: uniqueAssignees },
    }),
    enqueueJob(
      JOB_QUEUES.NOTIFICATIONS,
      JOB_NAMES.TASK_ASSIGNMENT_NOTIFICATION,
      {
        recipientIds: uniqueAssignees,
        senderId: adminId,
        type: NOTIFICATION_TYPES.TASK_ASSIGNED,
        title: 'New task assigned',
        message: `You were assigned "${populated.title}" (${populated.priority} priority).`,
        entityType: 'task',
        entityId: populated._id,
      },
      { fallback: createNotificationsForUsers }
    ),
    cache.delByPrefix('dashboard:'),
  ]);

  return populated;
};

export const getTaskById = async (taskId, requester) => {
  const task = await Task.findById(taskId).populate(TASK_POPULATE).lean();
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);
  return task;
};

export const updateTaskById = async (taskId, payload, adminId = null) => {
  const existing = await Task.findById(taskId).lean();
  if (!existing) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  const updates = {};
  if (payload.title !== undefined) updates.title = payload.title.trim();
  if (payload.description !== undefined) updates.description = payload.description.trim();
  if (payload.priority !== undefined) updates.priority = payload.priority;
  if (payload.status !== undefined) {
    updates.status = payload.status;
    if (payload.status === TASK_STATUSES.COMPLETED) {
      updates.progress = 100;
    }
  }
  if (payload.startDate !== undefined) updates.startDate = payload.startDate || null;
  if (payload.dueDate !== undefined) updates.dueDate = payload.dueDate || null;
  if (payload.assignedTo !== undefined) {
    updates.assignedTo = await verifyAssigneesExist(payload.assignedTo);
  }

  const updated = await Task.findByIdAndUpdate(taskId, updates, {
    new: true,
    runValidators: true,
  })
    .populate(TASK_POPULATE)
    .lean();

  const prevIds = new Set((existing.assignedTo || []).map(String));
  const nextIds = (updated.assignedTo || []).map((u) => String(u._id));
  const assigneesChanged =
    updates.assignedTo !== undefined &&
    (prevIds.size !== nextIds.length || nextIds.some((id) => !prevIds.has(id)));

  if (assigneesChanged) {
    const newlyAdded = nextIds.filter((id) => !prevIds.has(id));
    const notifyTargets = newlyAdded.length > 0 ? newlyAdded : nextIds;
    const assigneeNames = (updated.assignedTo || []).map((u) => u.name).join(', ');

    await Promise.all([
      recordActivity({
        actorId: adminId,
        action: ACTIVITY_ACTIONS.TASK_REASSIGNED,
        entityType: ACTIVITY_ENTITIES.TASK,
        entityId: updated._id,
        description: `Reassigned task "${updated.title}" to ${assigneeNames}`,
        metadata: { assignees: nextIds },
      }),
      enqueueJob(
        JOB_QUEUES.NOTIFICATIONS,
        JOB_NAMES.TASK_ASSIGNMENT_NOTIFICATION,
        {
          recipientIds: notifyTargets,
          senderId: adminId,
          type: NOTIFICATION_TYPES.TASK_REASSIGNED,
          title: 'Task reassigned',
          message: `Task "${updated.title}" has been assigned to you.`,
          entityType: 'task',
          entityId: updated._id,
        },
        { fallback: createNotificationsForUsers }
      ),
    ]);
  } else {
    await recordActivity({
      actorId: adminId,
      action: ACTIVITY_ACTIONS.TASK_UPDATED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: updated._id,
      description: `Updated task "${updated.title}"`,
      metadata: updates,
    });
  }

  await cache.delByPrefix('dashboard:');
  return updated;
};

export const updateTaskStatus = async (taskId, status, requester) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);

  if (requester.role !== USER_ROLES.SUPER_ADMIN) {
    if (status === TASK_STATUSES.CANCELLED) {
      throw new ApiError(HTTP_STATUS.FORBIDDEN, 'Only Super Admin can cancel tasks');
    }
    if (task.status === TASK_STATUSES.CANCELLED) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Cancelled tasks can only be updated by Super Admin'
      );
    }
  }

  const previousStatus = task.status;
  task.status = status;
  if (status === TASK_STATUSES.COMPLETED) {
    task.progress = 100;
    task.submittedAt = new Date();
    task.rejectionReason = '';
    if (requester.role !== USER_ROLES.SUPER_ADMIN) {
      task.reviewStatus = TASK_REVIEW_STATUSES.PENDING_REVIEW;
    } else if (
      task.reviewStatus === TASK_REVIEW_STATUSES.NONE ||
      task.reviewStatus === TASK_REVIEW_STATUSES.REJECTED
    ) {
      task.reviewStatus = TASK_REVIEW_STATUSES.APPROVED;
      task.reviewedBy = requester._id;
      task.reviewedAt = new Date();
    }
  } else if (status === TASK_STATUSES.ASSIGNED && task.progress === 100) {
    task.progress = 0;
    if (task.reviewStatus === TASK_REVIEW_STATUSES.PENDING_REVIEW) {
      task.reviewStatus = TASK_REVIEW_STATUSES.NONE;
    }
  } else if (
    status === TASK_STATUSES.IN_PROGRESS &&
    task.reviewStatus === TASK_REVIEW_STATUSES.PENDING_REVIEW
  ) {
    task.reviewStatus = TASK_REVIEW_STATUSES.NONE;
  }
  await task.save();

  const populated = await Task.findById(task._id).populate(TASK_POPULATE).lean();

  const tasksToRun = [
    recordActivity({
      actorId: requester._id,
      action: ACTIVITY_ACTIONS.TASK_STATUS_UPDATED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: populated._id,
      description: `Changed task "${populated.title}" status from ${previousStatus} to ${status}`,
      metadata: { previousStatus, status },
    }),
  ];

  if (
    status === TASK_STATUSES.COMPLETED &&
    previousStatus !== TASK_STATUSES.COMPLETED &&
    populated.assignedBy &&
    String(populated.assignedBy._id) !== String(requester._id)
  ) {
    tasksToRun.push(
      createNotificationsForUsers({
        recipientIds: [populated.assignedBy._id],
        senderId: requester._id,
        type: NOTIFICATION_TYPES.TASK_COMPLETED,
        title: 'Work submitted for review',
        message: `${requester.name} completed "${populated.title}" and submitted it for your review.`,
        entityType: 'task',
        entityId: populated._id,
      })
    );
  }

  await Promise.all(tasksToRun);
  await cache.delByPrefix('dashboard:');
  return populated;
};

export const addTaskComment = async (taskId, text, requester) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);

  task.comments.push({
    author: requester._id,
    text: text.trim(),
  });
  await task.save();

  return Task.findById(task._id).populate(TASK_POPULATE).lean();
};

export const updateTaskProgress = async (taskId, progressValue, requester) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);

  if (requester.role !== USER_ROLES.SUPER_ADMIN && task.status === TASK_STATUSES.CANCELLED) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      'Cancelled tasks can only be updated by Super Admin'
    );
  }

  const nextProgress = Math.round(Number(progressValue));
  const previousStatus = task.status;
  task.progress = nextProgress;

  if (nextProgress === 100) {
    task.status = TASK_STATUSES.COMPLETED;
    task.submittedAt = new Date();
    task.rejectionReason = '';
    if (requester.role !== USER_ROLES.SUPER_ADMIN) {
      task.reviewStatus = TASK_REVIEW_STATUSES.PENDING_REVIEW;
    }
  } else if (nextProgress > 0 && task.status === TASK_STATUSES.ASSIGNED) {
    task.status = TASK_STATUSES.IN_PROGRESS;
  } else if (nextProgress < 100 && task.status === TASK_STATUSES.COMPLETED) {
    task.status = TASK_STATUSES.IN_PROGRESS;
    if (task.reviewStatus === TASK_REVIEW_STATUSES.PENDING_REVIEW) {
      task.reviewStatus = TASK_REVIEW_STATUSES.NONE;
    }
  }

  await task.save();
  const populated = await Task.findById(task._id).populate(TASK_POPULATE).lean();

  const tasksToRun = [
    recordActivity({
      actorId: requester._id,
      action: ACTIVITY_ACTIONS.TASK_UPDATED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: populated._id,
      description: `Updated task "${populated.title}" progress to ${nextProgress}%`,
      metadata: { progress: nextProgress, status: populated.status },
    }),
    cache.delByPrefix('dashboard:'),
  ];

  if (
    populated.status === TASK_STATUSES.COMPLETED &&
    previousStatus !== TASK_STATUSES.COMPLETED &&
    populated.assignedBy &&
    String(populated.assignedBy._id) !== String(requester._id)
  ) {
    tasksToRun.push(
      createNotificationsForUsers({
        recipientIds: [populated.assignedBy._id],
        senderId: requester._id,
        type: NOTIFICATION_TYPES.TASK_COMPLETED,
        title: 'Work submitted for review',
        message: `${requester.name} completed "${populated.title}" (100%) and submitted it for review.`,
        entityType: 'task',
        entityId: populated._id,
      })
    );
  }

  await Promise.all(tasksToRun);
  return populated;
};

export const reviewTaskWork = async (taskId, { decision, rejectionReason = '' }, adminUser) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  if (task.status === TASK_STATUSES.CANCELLED) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Cancelled tasks cannot be reviewed');
  }

  const isApproved = decision === TASK_REVIEW_STATUSES.APPROVED;

  if (isApproved) {
    task.reviewStatus = TASK_REVIEW_STATUSES.APPROVED;
    task.status = TASK_STATUSES.COMPLETED;
    task.progress = 100;
    task.rejectionReason = '';
  } else {
    task.reviewStatus = TASK_REVIEW_STATUSES.REJECTED;
    task.status = TASK_STATUSES.IN_PROGRESS;
    if (task.progress === 100) {
      task.progress = 75;
    }
    task.rejectionReason = rejectionReason.trim();
  }

  task.reviewedBy = adminUser._id;
  task.reviewedAt = new Date();
  await task.save();

  const populated = await Task.findById(task._id).populate(TASK_POPULATE).lean();
  const recipientIds = (populated.assignedTo || []).map((u) => String(u._id));

  const tasksToRun = [
    recordActivity({
      actorId: adminUser._id,
      action: ACTIVITY_ACTIONS.TASK_REVIEWED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: populated._id,
      description: isApproved
        ? `Accepted submitted work for "${populated.title}"`
        : `Rejected submitted work for "${populated.title}": ${task.rejectionReason}`,
      metadata: {
        decision,
        rejectionReason: task.rejectionReason || undefined,
      },
    }),
    cache.delByPrefix('dashboard:'),
  ];

  if (recipientIds.length > 0) {
    tasksToRun.push(
      createNotificationsForUsers({
        recipientIds,
        senderId: adminUser._id,
        type: isApproved ? NOTIFICATION_TYPES.TASK_APPROVED : NOTIFICATION_TYPES.TASK_REJECTED,
        title: isApproved ? 'Work accepted' : 'Work rejected — rework required',
        message: isApproved
          ? `${adminUser.name} accepted your submitted work for "${populated.title}".`
          : `${adminUser.name} rejected "${populated.title}". Reason: ${task.rejectionReason}`,
        entityType: 'task',
        entityId: populated._id,
      })
    );
  }

  await Promise.all(tasksToRun);
  return populated;
};

export const addTaskAttachment = async (taskId, file, requester) => {
  if (!file) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Please select a file to upload');
  }

  const task = await Task.findById(taskId);
  if (!task) {
    removeUploadedFile(`/uploads/tasks/${file.filename}`);
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);

  task.attachments.push({
    filename: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    url: `/uploads/tasks/${file.filename}`,
    uploadedBy: requester._id,
  });
  await task.save();

  await recordActivity({
    actorId: requester._id,
    action: ACTIVITY_ACTIONS.TASK_UPDATED,
    entityType: ACTIVITY_ENTITIES.TASK,
    entityId: task._id,
    description: `Uploaded attachment "${file.originalname}" to "${task.title}"`,
  });

  return Task.findById(task._id).populate(TASK_POPULATE).lean();
};

export const removeTaskAttachment = async (taskId, attachmentId, requester) => {
  const task = await Task.findById(taskId);
  if (!task) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  ensureTaskAccess(task, requester);

  const attachment = task.attachments.id(attachmentId);
  if (!attachment) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Attachment not found');
  }

  if (
    requester.role !== USER_ROLES.SUPER_ADMIN &&
    String(attachment.uploadedBy) !== String(requester._id)
  ) {
    throw new ApiError(HTTP_STATUS.FORBIDDEN, 'You can only remove attachments you uploaded');
  }

  const fileUrl = attachment.url;
  attachment.deleteOne();
  await task.save();
  removeUploadedFile(fileUrl);

  return Task.findById(task._id).populate(TASK_POPULATE).lean();
};

export const getCalendarTasks = async (requester, { month, startDate, endDate, userId } = {}) => {
  const now = new Date();
  let rangeStart;
  let rangeEnd;

  if (startDate && endDate) {
    rangeStart = new Date(`${startDate}T00:00:00.000`);
    rangeEnd = new Date(`${endDate}T23:59:59.999`);
  } else {
    const targetMonth =
      month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const [y, m] = targetMonth.split('-').map(Number);
    rangeStart = new Date(y, m - 1, 1, 0, 0, 0, 0);
    rangeEnd = new Date(y, m, 0, 23, 59, 59, 999);
  }

  const baseFilter = {};
  if (requester.role !== USER_ROLES.SUPER_ADMIN) {
    baseFilter.assignedTo = requester._id;
  } else if (userId) {
    baseFilter.assignedTo = userId;
  }

  const sevenDaysFromNow = new Date(now.getTime() + 7 * 86400000);

  const [tasks, upcomingDeadlines, overdueTasks] = await Promise.all([
    Task.find({
      ...baseFilter,
      $or: [
        { dueDate: { $gte: rangeStart, $lte: rangeEnd } },
        { startDate: { $gte: rangeStart, $lte: rangeEnd } },
        { startDate: { $lte: rangeStart }, dueDate: { $gte: rangeEnd } },
      ],
    })
      .populate(TASK_POPULATE)
      .sort({ dueDate: 1, createdAt: -1 })
      .lean(),
    Task.find({
      ...baseFilter,
      status: { $in: [TASK_STATUSES.ASSIGNED, TASK_STATUSES.IN_PROGRESS] },
      dueDate: { $gte: now, $lte: sevenDaysFromNow },
    })
      .populate(TASK_POPULATE)
      .sort({ dueDate: 1 })
      .limit(10)
      .lean(),
    Task.find({
      ...baseFilter,
      status: { $in: [TASK_STATUSES.ASSIGNED, TASK_STATUSES.IN_PROGRESS] },
      dueDate: { $lt: now },
    })
      .populate(TASK_POPULATE)
      .sort({ dueDate: 1 })
      .limit(10)
      .lean(),
  ]);

  return {
    tasks,
    upcomingDeadlines,
    overdueTasks,
  };
};

export const deleteTaskById = async (taskId, adminId = null) => {
  const deleted = await Task.findByIdAndDelete(taskId).lean();
  if (!deleted) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Task not found');
  }

  for (const att of deleted.attachments || []) {
    removeUploadedFile(att.url);
  }

  await Promise.all([
    recordActivity({
      actorId: adminId,
      action: ACTIVITY_ACTIONS.TASK_DELETED,
      entityType: ACTIVITY_ENTITIES.TASK,
      entityId: deleted._id,
      description: `Deleted task "${deleted.title}"`,
    }),
    cache.delByPrefix('dashboard:'),
  ]);

  return deleted;
};
