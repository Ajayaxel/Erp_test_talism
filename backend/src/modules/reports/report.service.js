import { TASK_STATUSES, USER_ROLES, USER_STATUSES } from '../../constants/index.js';
import { Task } from '../tasks/task.model.js';
import { User } from '../users/user.model.js';

const buildMonthlySeries = (tasks, monthsBack = 6) => {
  const series = [];
  const now = new Date();

  for (let offset = monthsBack - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    series.push({ key, label, created: 0, completed: 0, completionRate: 0 });
  }

  const map = new Map(series.map((s) => [s.key, s]));

  for (const task of tasks) {
    const createdDate = new Date(task.createdAt);
    const createdKey = `${createdDate.getFullYear()}-${String(createdDate.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const bucket = map.get(createdKey);
    if (bucket) bucket.created += 1;

    if (task.status === TASK_STATUSES.COMPLETED) {
      const doneDate = new Date(task.updatedAt);
      const doneKey = `${doneDate.getFullYear()}-${String(doneDate.getMonth() + 1).padStart(
        2,
        '0'
      )}`;
      const doneBucket = map.get(doneKey);
      if (doneBucket) doneBucket.completed += 1;
    }
  }

  for (const item of series) {
    item.completionRate =
      item.created > 0 ? Math.min(100, Math.round((item.completed / item.created) * 100)) : 0;
  }

  return series;
};

export const getAnalyticsReport = async ({ startDate, endDate, department } = {}) => {
  const userFilter = { role: USER_ROLES.USER, status: USER_STATUSES.ACTIVE };
  if (department) userFilter.department = department;

  const taskFilter = {};
  if (startDate || endDate) {
    taskFilter.createdAt = {};
    if (startDate) taskFilter.createdAt.$gte = new Date(`${startDate}T00:00:00.000`);
    if (endDate) taskFilter.createdAt.$lte = new Date(`${endDate}T23:59:59.999`);
  }

  const [employees, tasks] = await Promise.all([
    User.find(userFilter).select('name email department avatarUrl').sort({ name: 1 }).lean(),
    Task.find(taskFilter)
      .populate('assignedTo', 'name email department avatarUrl')
      .populate('assignedBy', 'name avatarUrl')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const now = new Date();
  const employeeIdSet = new Set(employees.map((e) => String(e._id)));
  const scopedTasks = department
    ? tasks.filter((t) => (t.assignedTo || []).some((u) => employeeIdSet.has(String(u._id))))
    : tasks;

  const isOverdue = (t) =>
    t.dueDate &&
    new Date(t.dueDate) < now &&
    (t.status === TASK_STATUSES.ASSIGNED || t.status === TASK_STATUSES.IN_PROGRESS);

  // 1. Employee Performance
  const employeePerformance = employees.map((emp) => {
    const empTasks = scopedTasks.filter((t) =>
      (t.assignedTo || []).some((u) => String(u._id) === String(emp._id))
    );
    const completed = empTasks.filter((t) => t.status === TASK_STATUSES.COMPLETED).length;
    const inProgress = empTasks.filter((t) => t.status === TASK_STATUSES.IN_PROGRESS).length;
    const pending = empTasks.filter((t) => t.status === TASK_STATUSES.ASSIGNED).length;
    const overdue = empTasks.filter(isOverdue).length;
    const totalAssigned = empTasks.length;

    return {
      user: emp,
      totalAssigned,
      completed,
      inProgress,
      pending,
      overdue,
      completionRate: totalAssigned > 0 ? Math.round((completed / totalAssigned) * 100) : 0,
    };
  });

  // 2. Department-wise breakdown
  const deptMap = new Map();
  for (const emp of employees) {
    const dept = emp.department || 'Unassigned';
    if (!deptMap.has(dept)) {
      deptMap.set(dept, {
        department: dept,
        staffCount: 0,
        totalTasks: 0,
        completedTasks: 0,
        pendingTasks: 0,
        overdueTasks: 0,
      });
    }
    deptMap.get(dept).staffCount += 1;
  }

  for (const task of scopedTasks) {
    const deptsOnTask = new Set(
      (task.assignedTo || []).map((u) => u.department || 'Unassigned')
    );
    for (const dept of deptsOnTask) {
      if (!deptMap.has(dept)) {
        deptMap.set(dept, {
          department: dept,
          staffCount: 0,
          totalTasks: 0,
          completedTasks: 0,
          pendingTasks: 0,
          overdueTasks: 0,
        });
      }
      const entry = deptMap.get(dept);
      entry.totalTasks += 1;
      if (task.status === TASK_STATUSES.COMPLETED) entry.completedTasks += 1;
      if (
        task.status === TASK_STATUSES.ASSIGNED ||
        task.status === TASK_STATUSES.IN_PROGRESS
      ) {
        entry.pendingTasks += 1;
      }
      if (isOverdue(task)) entry.overdueTasks += 1;
    }
  }

  const departmentReport = Array.from(deptMap.values()).map((d) => ({
    ...d,
    completionRate: d.totalTasks > 0 ? Math.round((d.completedTasks / d.totalTasks) * 100) : 0,
  }));

  // 3. Task lists by category
  const completedTasks = scopedTasks.filter((t) => t.status === TASK_STATUSES.COMPLETED);
  const pendingTasks = scopedTasks.filter(
    (t) => t.status === TASK_STATUSES.ASSIGNED || t.status === TASK_STATUSES.IN_PROGRESS
  );
  const overdueTasks = scopedTasks
    .filter(isOverdue)
    .map((t) => ({
      ...t,
      daysOverdue: Math.max(1, Math.ceil((now - new Date(t.dueDate)) / 86400000)),
    }));

  // 4. Monthly productivity (last 6 months)
  const monthlyProductivity = buildMonthlySeries(scopedTasks, 6);

  const departments = Array.from(
    new Set(employees.map((e) => e.department).filter(Boolean))
  ).sort();

  const totalTasks = scopedTasks.length;

  return {
    summary: {
      totalTasks,
      completedTasks: completedTasks.length,
      pendingTasks: pendingTasks.length,
      overdueTasks: overdueTasks.length,
      completionRate: totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0,
      activeEmployees: employees.length,
    },
    departments,
    employeePerformance,
    departmentReport,
    completedTasks,
    pendingTasks,
    overdueTasks,
    monthlyProductivity,
  };
};
