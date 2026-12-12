import mongoose from 'mongoose';
import { USER_ROLE_LIST, USER_STATUS_LIST } from '../../constants/index.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const validateName = (name, errors) => {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    errors.push({ field: 'name', message: 'Name must be between 2 and 80 characters' });
  }
};

const validateEmail = (email, errors) => {
  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push({ field: 'email', message: 'Please provide a valid email address' });
  }
};

const validateRole = (role, errors) => {
  if (!USER_ROLE_LIST.includes(role)) {
    errors.push({ field: 'role', message: `Role must be one of: ${USER_ROLE_LIST.join(', ')}` });
  }
};

const validateStatus = (status, errors) => {
  if (!USER_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${USER_STATUS_LIST.join(', ')}`,
    });
  }
};

export const validateUserIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return [{ field: 'id', message: `Invalid value for id: ${req.params.id}` }];
  }
  return [];
};

export const validateListUsersQuery = (req) => {
  const errors = [];
  const { page, limit, role, status } = req.query;

  if (page !== undefined && (Number.isNaN(Number(page)) || Number(page) < 1)) {
    errors.push({ field: 'page', message: 'Page must be a positive number' });
  }
  if (limit !== undefined && (Number.isNaN(Number(limit)) || Number(limit) < 1)) {
    errors.push({ field: 'limit', message: 'Limit must be a positive number' });
  }
  if (role && !USER_ROLE_LIST.includes(role)) {
    errors.push({ field: 'role', message: `Role must be one of: ${USER_ROLE_LIST.join(', ')}` });
  }
  if (status && !USER_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${USER_STATUS_LIST.join(', ')}`,
    });
  }

  return errors;
};

export const validateCreateUser = (req) => {
  const errors = [];
  const { name, email, role, status, department } = req.body || {};

  if (name === undefined) {
    errors.push({ field: 'name', message: 'Name is required' });
  } else {
    validateName(name, errors);
  }

  if (email === undefined) {
    errors.push({ field: 'email', message: 'Email is required' });
  } else {
    validateEmail(email, errors);
  }

  if (role !== undefined) validateRole(role, errors);
  if (status !== undefined) validateStatus(status, errors);
  if (department !== undefined && typeof department !== 'string') {
    errors.push({ field: 'department', message: 'Department must be a string' });
  }

  return errors;
};

export const validateUpdateUser = (req) => {
  const errors = validateUserIdParam(req);
  const { name, email, role, status, department } = req.body || {};

  if (name !== undefined) validateName(name, errors);
  if (email !== undefined) validateEmail(email, errors);
  if (role !== undefined) validateRole(role, errors);
  if (status !== undefined) validateStatus(status, errors);
  if (department !== undefined && typeof department !== 'string') {
    errors.push({ field: 'department', message: 'Department must be a string' });
  }

  return errors;
};

export const validateUpdateUserStatus = (req) => {
  const errors = validateUserIdParam(req);
  const { status } = req.body || {};

  if (!USER_STATUS_LIST.includes(status)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${USER_STATUS_LIST.join(', ')}`,
    });
  }

  return errors;
};

export const validateBulkImportUsers = (req) => {
  const errors = [];
  const { users } = req.body || {};

  if (!Array.isArray(users) || users.length === 0) {
    errors.push({ field: 'users', message: 'Provide a non-empty array of users to import' });
  } else if (users.length > 500) {
    errors.push({ field: 'users', message: 'Cannot import more than 500 users in one batch' });
  }

  return errors;
};
