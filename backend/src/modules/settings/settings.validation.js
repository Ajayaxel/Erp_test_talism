const TIME_REGEX = /^\d{2}:\d{2}$/;

export const validateUpdateSettings = (req) => {
  const errors = [];
  const {
    organizationName,
    workStartTime,
    lateGraceMinutes,
    halfDayMinMinutes,
    deadlineReminderHours,
    enableDeadlineReminders,
    enableOverdueAlerts,
  } = req.body || {};

  if (
    organizationName !== undefined &&
    (typeof organizationName !== 'string' ||
      organizationName.trim().length < 2 ||
      organizationName.trim().length > 100)
  ) {
    errors.push({
      field: 'organizationName',
      message: 'Organization name must be between 2 and 100 characters',
    });
  }

  if (workStartTime !== undefined && !TIME_REGEX.test(workStartTime)) {
    errors.push({ field: 'workStartTime', message: 'Work start time must be HH:MM' });
  }

  if (
    lateGraceMinutes !== undefined &&
    (Number.isNaN(Number(lateGraceMinutes)) ||
      Number(lateGraceMinutes) < 0 ||
      Number(lateGraceMinutes) > 120)
  ) {
    errors.push({
      field: 'lateGraceMinutes',
      message: 'Late grace minutes must be between 0 and 120',
    });
  }

  if (
    halfDayMinMinutes !== undefined &&
    (Number.isNaN(Number(halfDayMinMinutes)) ||
      Number(halfDayMinMinutes) < 60 ||
      Number(halfDayMinMinutes) > 480)
  ) {
    errors.push({
      field: 'halfDayMinMinutes',
      message: 'Half-day minimum minutes must be between 60 and 480',
    });
  }

  if (
    deadlineReminderHours !== undefined &&
    (Number.isNaN(Number(deadlineReminderHours)) ||
      Number(deadlineReminderHours) < 1 ||
      Number(deadlineReminderHours) > 168)
  ) {
    errors.push({
      field: 'deadlineReminderHours',
      message: 'Deadline reminder hours must be between 1 and 168',
    });
  }

  if (enableDeadlineReminders !== undefined && typeof enableDeadlineReminders !== 'boolean') {
    errors.push({
      field: 'enableDeadlineReminders',
      message: 'enableDeadlineReminders must be a boolean',
    });
  }

  if (enableOverdueAlerts !== undefined && typeof enableOverdueAlerts !== 'boolean') {
    errors.push({
      field: 'enableOverdueAlerts',
      message: 'enableOverdueAlerts must be a boolean',
    });
  }

  return errors;
};
