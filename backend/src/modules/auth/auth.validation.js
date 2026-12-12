const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const validateLogin = (req) => {
  const errors = [];
  const { email, password } = req.body || {};

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.push({ field: 'password', message: 'Password is required' });
  }

  return errors;
};

export const validateChangePassword = (req) => {
  const errors = [];
  const { currentPassword, newPassword } = req.body || {};

  if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
    errors.push({ field: 'currentPassword', message: 'Current password is required' });
  }

  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    errors.push({
      field: 'newPassword',
      message: 'New password must be at least 8 characters long',
    });
  }

  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors.push({
      field: 'newPassword',
      message: 'New password must be different from the current password',
    });
  }

  return errors;
};

export const validateUpdateProfile = (req) => {
  const errors = [];
  const { name, phone, department, designation, preferences } = req.body || {};

  if (
    name !== undefined &&
    (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80)
  ) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 80 characters' });
  }

  if (phone !== undefined && (typeof phone !== 'string' || phone.trim().length > 30)) {
    errors.push({ field: 'phone', message: 'Phone must be a string up to 30 characters' });
  }

  if (
    department !== undefined &&
    (typeof department !== 'string' || department.trim().length > 80)
  ) {
    errors.push({ field: 'department', message: 'Department cannot exceed 80 characters' });
  }

  if (
    designation !== undefined &&
    (typeof designation !== 'string' || designation.trim().length > 80)
  ) {
    errors.push({ field: 'designation', message: 'Designation cannot exceed 80 characters' });
  }

  if (preferences !== undefined && (typeof preferences !== 'object' || preferences === null)) {
    errors.push({ field: 'preferences', message: 'Preferences must be an object' });
  }

  if (
    preferences?.defaultNavLayout !== undefined &&
    !['topnav', 'sidebar'].includes(preferences.defaultNavLayout)
  ) {
    errors.push({
      field: 'preferences.defaultNavLayout',
      message: 'Default navigation layout must be topnav or sidebar',
    });
  }

  return errors;
};
