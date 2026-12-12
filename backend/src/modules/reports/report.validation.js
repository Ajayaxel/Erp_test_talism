const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const validateReportFilters = (req) => {
  const errors = [];
  const { startDate, endDate } = req.query;

  if (startDate && !DATE_REGEX.test(startDate)) {
    errors.push({ field: 'startDate', message: 'Start date must be YYYY-MM-DD' });
  }
  if (endDate && !DATE_REGEX.test(endDate)) {
    errors.push({ field: 'endDate', message: 'End date must be YYYY-MM-DD' });
  }
  if (startDate && endDate && endDate < startDate) {
    errors.push({ field: 'endDate', message: 'End date cannot be earlier than start date' });
  }

  return errors;
};

export const validateReportExport = (req) => {
  const errors = [];
  const { format = 'excel', startDate, endDate } = req.body || {};

  if (!['excel', 'pdf'].includes(format)) {
    errors.push({ field: 'format', message: 'Format must be excel or pdf' });
  }
  if (startDate && !DATE_REGEX.test(startDate)) {
    errors.push({ field: 'startDate', message: 'Start date must be YYYY-MM-DD' });
  }
  if (endDate && !DATE_REGEX.test(endDate)) {
    errors.push({ field: 'endDate', message: 'End date must be YYYY-MM-DD' });
  }
  if (startDate && endDate && endDate < startDate) {
    errors.push({ field: 'endDate', message: 'End date cannot be earlier than start date' });
  }

  return errors;
};
