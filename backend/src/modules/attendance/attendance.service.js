import {
  ACTIVITY_ACTIONS,
  ACTIVITY_ENTITIES,
  ATTENDANCE_STATUSES,
  HTTP_STATUS,
  LEAVE_STATUSES,
  USER_ROLES,
  USER_STATUSES,
} from '../../constants/index.js';
import { withTransaction } from '../../database/index.js';
import { buildPaginationMeta, parsePagination } from '../../helpers/index.js';
import { ApiError } from '../../utils/index.js';
import { recordActivity } from '../activityLogs/activityLog.service.js';
import { getGlobalSettings } from '../settings/settings.service.js';
import { User } from '../users/user.model.js';
import { Attendance } from './attendance.model.js';
import { Leave } from './leave.model.js';

const toLocalDateKey = (date = new Date()) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const toMonthKey = (date = new Date()) => toLocalDateKey(date).slice(0, 7);

const getMonthBounds = (monthStr = toMonthKey()) => {
  const [year, month] = monthStr.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    month: monthStr,
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(lastDay).padStart(2, '0')}`,
  };
};

const enumerateDateKeys = (startDateStr, endDateStr) => {
  const dates = [];
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const cursor = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  while (cursor <= end) {
    dates.push(toLocalDateKey(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
};

const evaluateArrival = (now = new Date(), settings) => {
  const [hours, minutes] = settings.workStartTime.split(':').map(Number);
  const shiftStart = new Date(now);
  shiftStart.setHours(hours || 9, minutes || 30, 0, 0);

  const graceDeadline = new Date(shiftStart.getTime() + settings.lateGraceMinutes * 60000);

  if (now > graceDeadline) {
    const lateMinutes = Math.max(1, Math.round((now.getTime() - shiftStart.getTime()) / 60000));
    return {
      isLate: true,
      lateMinutes,
      status: ATTENDANCE_STATUSES.LATE,
    };
  }

  return {
    isLate: false,
    lateMinutes: 0,
    status: ATTENDANCE_STATUSES.PRESENT,
  };
};

export const getMyTodayStatus = async (userId) => {
  const today = toLocalDateKey();
  const [record, settings] = await Promise.all([
    Attendance.findOne({ user: userId, date: today }).lean(),
    getGlobalSettings(),
  ]);

  return {
    date: today,
    record,
    shiftPolicy: {
      workStartTime: settings.workStartTime,
      lateGraceMinutes: settings.lateGraceMinutes,
      halfDayMinMinutes: settings.halfDayMinMinutes,
    },
  };
};

export const checkIn = async (userId, notes = '') => {
  const now = new Date();
  const today = toLocalDateKey(now);

  const [existing, settings] = await Promise.all([
    Attendance.findOne({ user: userId, date: today }),
    getGlobalSettings(),
  ]);
  if (existing) {
    if (existing.status === ATTENDANCE_STATUSES.ON_LEAVE) {
      throw new ApiError(HTTP_STATUS.CONFLICT, 'You have an approved leave for today');
    }
    throw new ApiError(HTTP_STATUS.CONFLICT, 'You have already checked in today');
  }

  const arrival = evaluateArrival(now, settings);

  const created = await Attendance.create({
    user: userId,
    date: today,
    checkIn: now,
    status: arrival.status,
    isLate: arrival.isLate,
    lateMinutes: arrival.lateMinutes,
    notes: notes?.trim() || '',
  });

  return Attendance.findById(created._id).populate('user', 'name email department avatarUrl').lean();
};

export const checkOut = async (userId, notes = '') => {
  const now = new Date();
  const today = toLocalDateKey(now);

  const [record, settings] = await Promise.all([
    Attendance.findOne({ user: userId, date: today }),
    getGlobalSettings(),
  ]);
  if (!record || !record.checkIn) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Please check in before checking out');
  }
  if (record.checkOut) {
    throw new ApiError(HTTP_STATUS.CONFLICT, 'You have already checked out today');
  }

  const workMinutes = Math.max(0, Math.round((now.getTime() - record.checkIn.getTime()) / 60000));
  record.checkOut = now;
  record.workMinutes = workMinutes;

  if (!record.isLate && workMinutes < settings.halfDayMinMinutes) {
    record.status = ATTENDANCE_STATUSES.HALF_DAY;
  }

  if (notes && notes.trim()) {
    record.notes = record.notes ? `${record.notes} | ${notes.trim()}` : notes.trim();
  }

  await record.save();
  return Attendance.findById(record._id).populate('user', 'name email department avatarUrl').lean();
};

export const getDailyAttendance = async ({
  date = toLocalDateKey(),
  status,
  search,
  page = 1,
  limit = 20,
} = {}) => {
  const [employees, dayRecords, pendingLeavesCount] = await Promise.all([
    User.find({ role: USER_ROLES.USER, status: USER_STATUSES.ACTIVE })
      .select('name email department avatarUrl')
      .sort({ name: 1 })
      .lean(),
    Attendance.find({ date }).lean(),
    Leave.countDocuments({ status: LEAVE_STATUSES.PENDING }),
  ]);

  const recordMap = new Map(dayRecords.map((rec) => [String(rec.user), rec]));

  const merged = employees.map((emp) => {
    const rec = recordMap.get(String(emp._id));
    if (rec) {
      return {
        ...rec,
        user: emp,
      };
    }
    return {
      _id: `absent-${emp._id}-${date}`,
      user: emp,
      date,
      checkIn: null,
      checkOut: null,
      status: ATTENDANCE_STATUSES.ABSENT,
      isLate: false,
      lateMinutes: 0,
      workMinutes: 0,
      notes: '',
    };
  });

  const summary = {
    date,
    totalStaff: employees.length,
    present: merged.filter((r) => r.status === ATTENDANCE_STATUSES.PRESENT).length,
    late: merged.filter((r) => r.isLate).length,
    halfDay: merged.filter((r) => r.status === ATTENDANCE_STATUSES.HALF_DAY).length,
    onLeave: merged.filter((r) => r.status === ATTENDANCE_STATUSES.ON_LEAVE).length,
    absent: merged.filter((r) => r.status === ATTENDANCE_STATUSES.ABSENT).length,
    pendingLeaves: pendingLeavesCount,
  };

  let filtered = merged;
  if (status) {
    filtered =
      status === ATTENDANCE_STATUSES.LATE
        ? filtered.filter((r) => r.isLate)
        : filtered.filter((r) => r.status === status);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.user.name.toLowerCase().includes(q) ||
        r.user.email.toLowerCase().includes(q) ||
        (r.user.department || '').toLowerCase().includes(q)
    );
  }

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });
  const items = filtered.slice(skip, skip + safeLimit);

  return {
    summary,
    items,
    pagination: buildPaginationMeta(filtered.length, safePage, safeLimit),
  };
};

export const getMyMonthlyAttendance = async (
  userId,
  { month, status, page = 1, limit = 31 } = {}
) => {
  const { month: targetMonth, startDate, endDate } = getMonthBounds(month);
  const summaryFilter = {
    user: userId,
    date: { $gte: startDate, $lte: endDate },
  };
  const filter = {
    ...summaryFilter,
    ...(status
      ? status === ATTENDANCE_STATUSES.LATE
        ? { isLate: true }
        : { status }
      : {}),
  };

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit }, 31, 60);

  const [items, total, allMonthRecords, pendingLeaves, approvedLeaves] = await Promise.all([
    Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(safeLimit).lean(),
    Attendance.countDocuments(filter),
    Attendance.find(summaryFilter).lean(),
    Leave.countDocuments({ user: userId, status: LEAVE_STATUSES.PENDING }),
    Leave.countDocuments({ user: userId, status: LEAVE_STATUSES.APPROVED }),
  ]);

  const totalWorkMinutes = allMonthRecords.reduce((acc, r) => acc + (r.workMinutes || 0), 0);
  const summary = {
    month: targetMonth,
    presentDays: allMonthRecords.filter(
      (r) => r.status === ATTENDANCE_STATUSES.PRESENT || r.status === ATTENDANCE_STATUSES.LATE
    ).length,
    lateArrivals: allMonthRecords.filter((r) => r.isLate).length,
    halfDays: allMonthRecords.filter((r) => r.status === ATTENDANCE_STATUSES.HALF_DAY).length,
    leaveDays: allMonthRecords.filter((r) => r.status === ATTENDANCE_STATUSES.ON_LEAVE).length,
    totalWorkHours: Number((totalWorkMinutes / 60).toFixed(1)),
    pendingLeaves,
    approvedLeaves,
  };

  return {
    summary,
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const getMonthlyAttendanceOverview = async ({
  month,
  userId,
  page = 1,
  limit = 20,
} = {}) => {
  const { month: targetMonth, startDate, endDate } = getMonthBounds(month);

  const employeeFilter = { role: USER_ROLES.USER, status: USER_STATUSES.ACTIVE };
  if (userId) employeeFilter._id = userId;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [employees, totalEmployees, monthRecords] = await Promise.all([
    User.find(employeeFilter)
      .select('name email department avatarUrl')
      .sort({ name: 1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    User.countDocuments(employeeFilter),
    Attendance.find({
      date: { $gte: startDate, $lte: endDate },
      ...(userId ? { user: userId } : {}),
    }).lean(),
  ]);

  const grouped = new Map();
  for (const rec of monthRecords) {
    const key = String(rec.user);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(rec);
  }

  const items = employees.map((emp) => {
    const recs = grouped.get(String(emp._id)) || [];
    const totalWorkMinutes = recs.reduce((acc, r) => acc + (r.workMinutes || 0), 0);
    const totalLateMinutes = recs.reduce((acc, r) => acc + (r.lateMinutes || 0), 0);

    return {
      user: emp,
      month: targetMonth,
      presentDays: recs.filter((r) => r.status === ATTENDANCE_STATUSES.PRESENT).length,
      lateDays: recs.filter((r) => r.isLate).length,
      halfDays: recs.filter((r) => r.status === ATTENDANCE_STATUSES.HALF_DAY).length,
      leaveDays: recs.filter((r) => r.status === ATTENDANCE_STATUSES.ON_LEAVE).length,
      totalDaysLogged: recs.length,
      totalWorkHours: Number((totalWorkMinutes / 60).toFixed(1)),
      totalLateMinutes,
    };
  });

  return {
    month: targetMonth,
    items,
    pagination: buildPaginationMeta(totalEmployees, safePage, safeLimit),
  };
};

export const getLateArrivals = async ({
  date,
  month,
  userId,
  page = 1,
  limit = 20,
} = {}) => {
  const filter = { isLate: true };

  if (date) {
    filter.date = date;
  } else {
    const { startDate, endDate } = getMonthBounds(month);
    filter.date = { $gte: startDate, $lte: endDate };
  }

  if (userId) filter.user = userId;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Attendance.find(filter)
      .populate('user', 'name email department avatarUrl')
      .sort({ date: -1, checkIn: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Attendance.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const createLeaveRequest = async (userId, payload) => {
  const { leaveType, startDate, endDate, reason } = payload;

  const overlapping = await Leave.findOne({
    user: userId,
    status: { $in: [LEAVE_STATUSES.PENDING, LEAVE_STATUSES.APPROVED] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  }).lean();

  if (overlapping) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      'You already have a pending or approved leave overlapping these dates'
    );
  }

  const totalDays = enumerateDateKeys(startDate, endDate).length;

  const created = await Leave.create({
    user: userId,
    leaveType,
    startDate,
    endDate,
    totalDays,
    reason: reason.trim(),
  });

  return Leave.findById(created._id).populate('user', 'name email department avatarUrl').lean();
};

export const listMyLeaves = async (userId, { status, leaveType, page = 1, limit = 20 } = {}) => {
  const filter = { user: userId };
  if (status) filter.status = status;
  if (leaveType) filter.leaveType = leaveType;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Leave.find(filter)
      .populate('reviewedBy', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Leave.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const cancelMyLeave = async (leaveId, userId) => {
  const leave = await Leave.findOne({ _id: leaveId, user: userId });
  if (!leave) {
    throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Leave request not found');
  }
  if (leave.status !== LEAVE_STATUSES.PENDING) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'Only pending leave requests can be cancelled');
  }

  leave.status = LEAVE_STATUSES.CANCELLED;
  await leave.save();
  return leave.toObject();
};

export const listLeaves = async ({
  status,
  leaveType,
  userId,
  page = 1,
  limit = 20,
} = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (leaveType) filter.leaveType = leaveType;
  if (userId) filter.user = userId;

  const { page: safePage, limit: safeLimit, skip } = parsePagination({ page, limit });

  const [items, total] = await Promise.all([
    Leave.find(filter)
      .populate('user', 'name email department avatarUrl')
      .populate('reviewedBy', 'name email avatarUrl')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Leave.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, safePage, safeLimit),
  };
};

export const reviewLeave = async (leaveId, { status, reviewNote = '' }, adminId) => {
  return withTransaction(async (session) => {
    const leave = await Leave.findById(leaveId).session(session);
    if (!leave) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Leave request not found');
    }
    if (leave.status !== LEAVE_STATUSES.PENDING) {
      throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'This leave request has already been reviewed');
    }

    leave.status = status;
    leave.reviewedBy = adminId;
    leave.reviewedAt = new Date();
    leave.reviewNote = reviewNote?.trim() || '';
    await leave.save({ session });

    if (status === LEAVE_STATUSES.APPROVED) {
      const dateKeys = enumerateDateKeys(leave.startDate, leave.endDate);
      for (const dateKey of dateKeys) {
        await Attendance.updateOne(
          { user: leave.user, date: dateKey, checkIn: null },
          {
            $setOnInsert: {
              user: leave.user,
              date: dateKey,
            },
            $set: {
              status: ATTENDANCE_STATUSES.ON_LEAVE,
              isLate: false,
              lateMinutes: 0,
              notes: `Approved ${leave.leaveType} leave`,
            },
          },
          { upsert: true, session }
        );
      }
    }

    const populated = await Leave.findById(leave._id)
      .populate('user', 'name email department avatarUrl')
      .populate('reviewedBy', 'name email avatarUrl')
      .session(session)
      .lean();

    await recordActivity({
      actorId: adminId,
      action: ACTIVITY_ACTIONS.LEAVE_REVIEWED,
      entityType: ACTIVITY_ENTITIES.LEAVE,
      entityId: populated._id,
      description: `${status === LEAVE_STATUSES.APPROVED ? 'Approved' : 'Rejected'} ${populated.leaveType} leave for ${populated.user?.name || 'employee'}`,
      metadata: { status, startDate: populated.startDate, endDate: populated.endDate },
    });

    return populated;
  });
};

export const getAttendanceReport = async ({ month, startDate, endDate, userId } = {}) => {
  const bounds =
    startDate && endDate
      ? { startDate, endDate, label: `${startDate} to ${endDate}` }
      : (() => {
          const b = getMonthBounds(month);
          return { startDate: b.startDate, endDate: b.endDate, label: b.month };
        })();

  const employeeFilter = { role: USER_ROLES.USER, status: USER_STATUSES.ACTIVE };
  if (userId) employeeFilter._id = userId;

  const [employees, records] = await Promise.all([
    User.find(employeeFilter).select('name email department avatarUrl').sort({ name: 1 }).lean(),
    Attendance.find({
      date: { $gte: bounds.startDate, $lte: bounds.endDate },
      ...(userId ? { user: userId } : {}),
    }).lean(),
  ]);

  const byUser = new Map();
  for (const rec of records) {
    const key = String(rec.user);
    if (!byUser.has(key)) byUser.set(key, []);
    byUser.get(key).push(rec);
  }

  const rows = employees.map((emp) => {
    const list = byUser.get(String(emp._id)) || [];
    const presentDays = list.filter((r) => r.status === ATTENDANCE_STATUSES.PRESENT).length;
    const lateDays = list.filter((r) => r.isLate).length;
    const halfDays = list.filter((r) => r.status === ATTENDANCE_STATUSES.HALF_DAY).length;
    const leaveDays = list.filter((r) => r.status === ATTENDANCE_STATUSES.ON_LEAVE).length;
    const totalWorkMinutes = list.reduce((acc, r) => acc + (r.workMinutes || 0), 0);
    const totalLateMinutes = list.reduce((acc, r) => acc + (r.lateMinutes || 0), 0);

    return {
      user: emp,
      presentDays,
      lateDays,
      halfDays,
      leaveDays,
      totalLoggedDays: list.length,
      totalWorkHours: Number((totalWorkMinutes / 60).toFixed(1)),
      totalLateMinutes,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      presentDays: acc.presentDays + r.presentDays,
      lateDays: acc.lateDays + r.lateDays,
      halfDays: acc.halfDays + r.halfDays,
      leaveDays: acc.leaveDays + r.leaveDays,
      totalWorkHours: Number((acc.totalWorkHours + r.totalWorkHours).toFixed(1)),
      totalLateMinutes: acc.totalLateMinutes + r.totalLateMinutes,
    }),
    {
      presentDays: 0,
      lateDays: 0,
      halfDays: 0,
      leaveDays: 0,
      totalWorkHours: 0,
      totalLateMinutes: 0,
    }
  );

  return {
    range: bounds,
    totals,
    rows,
  };
};
