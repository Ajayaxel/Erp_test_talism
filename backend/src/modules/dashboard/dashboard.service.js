import {
  TASK_PRIORITY_LIST,
  TASK_STATUSES,
  USER_STATUSES,
} from '../../constants/index.js';
import { cache } from '../../utils/index.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';

const buildPriorityBreakdown = (countsByPriority, total) =>
  TASK_PRIORITY_LIST.map((priority) => {
    const count = countsByPriority[priority] || 0;
    const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
    return { priority, count, percentage };
  });

const mapStatusCounts = (statusAgg) => {
  const map = {};
  for (const row of statusAgg) {
    map[row._id] = row.count;
  }
  const pending = map[TASK_STATUSES.ASSIGNED] || 0;
  const inProgress = map[TASK_STATUSES.IN_PROGRESS] || 0;
  const completed = map[TASK_STATUSES.COMPLETED] || 0;
  const cancelled = map[TASK_STATUSES.CANCELLED] || 0;
  const total = pending + inProgress + completed + cancelled;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    totalTasks: total,
    pendingTasks: pending,
    inProgressTasks: inProgress,
    completedTasks: completed,
    cancelledTasks: cancelled,
    completionRate,
  };
};

const toLocalDateKey = (value) => {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const buildRecentDaysSeries = (tasks) => {
  const days = [];
  const now = new Date();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset);
    const key = toLocalDateKey(d);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    days.push({ key, label, count: 0 });
  }

  const indexMap = new Map(days.map((item, idx) => [item.key, idx]));
  for (const task of tasks) {
    const key = toLocalDateKey(task.createdAt);
    const idx = indexMap.get(key);
    if (idx !== undefined) {
      days[idx].count += 1;
    }
  }

  return days;
};

export const getAdminDashboard = async () => {
  const cacheKey = 'dashboard:admin';
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const sixDaysAgo = new Date();
  sixDaysAgo.setHours(0, 0, 0, 0);
  sixDaysAgo.setDate(sixDaysAgo.getDate() - 5);

  const [
    totalUsers,
    activeUsers,
    statusAgg,
    priorityAgg,
    recentWeekTasks,
    recentActivities,
    teamStatsAgg,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ status: USER_STATUSES.ACTIVE }),
    Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Task.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
    Task.find({ createdAt: { $gte: sixDaysAgo } }).select('createdAt').lean(),
    Task.find()
      .populate('assignedTo', 'name email department avatarUrl')
      .populate('assignedBy', 'name avatarUrl')
      .sort({ updatedAt: -1 })
      .limit(6)
      .lean(),
    Task.aggregate([
      { $unwind: '$assignedTo' },
      {
        $group: {
          _id: '$assignedTo',
          totalAssigned: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.COMPLETED] }, 1, 0] },
          },
          inProgress: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.IN_PROGRESS] }, 1, 0] },
          },
          pending: {
            $sum: { $cond: [{ $eq: ['$status', TASK_STATUSES.ASSIGNED] }, 1, 0] },
          },
        },
      },
      { $sort: { totalAssigned: -1 } },
      { $limit: 6 },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: '$user._id',
          name: '$user.name',
          email: '$user.email',
          department: '$user.department',
          avatarUrl: '$user.avatarUrl',
          totalAssigned: 1,
          completed: 1,
          inProgress: 1,
          pending: 1,
        },
      },
    ]),
  ]);

  const taskSummary = mapStatusCounts(statusAgg);
  const priorityMap = Object.fromEntries(priorityAgg.map((row) => [row._id, row.count]));

  const payload = {
    summary: {
      totalUsers,
      activeUsers,
      ...taskSummary,
    },
    priorityBreakdown: buildPriorityBreakdown(priorityMap, taskSummary.totalTasks),
    weeklyActivity: buildRecentDaysSeries(recentWeekTasks),
    teamPerformance: teamStatsAgg,
    recentActivities,
  };

  await cache.set(cacheKey, payload, 30);
  return payload;
};

export const getUserDashboard = async (userId) => {
  const cacheKey = `dashboard:user:${String(userId)}`;
  const cached = await cache.get(cacheKey);
  if (cached) return cached;

  const [statusAgg, priorityAgg, upcomingDeadlines, recentTasks] = await Promise.all([
    Task.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { assignedTo: userId } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.find({
      assignedTo: userId,
      status: { $in: [TASK_STATUSES.ASSIGNED, TASK_STATUSES.IN_PROGRESS] },
    })
      .populate('assignedBy', 'name avatarUrl')
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(6)
      .lean(),
    Task.find({ assignedTo: userId })
      .populate('assignedBy', 'name avatarUrl')
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean(),
  ]);

  const taskSummary = mapStatusCounts(statusAgg);
  const priorityMap = Object.fromEntries(priorityAgg.map((row) => [row._id, row.count]));

  const payload = {
    summary: {
      totalAssignedTasks: taskSummary.totalTasks,
      pendingTasks: taskSummary.pendingTasks,
      inProgressTasks: taskSummary.inProgressTasks,
      completedTasks: taskSummary.completedTasks,
      cancelledTasks: taskSummary.cancelledTasks,
      completionRate: taskSummary.completionRate,
    },
    priorityBreakdown: buildPriorityBreakdown(priorityMap, taskSummary.totalTasks),
    upcomingDeadlines,
    recentTasks,
  };

  await cache.set(cacheKey, payload, 30);
  return payload;
};
