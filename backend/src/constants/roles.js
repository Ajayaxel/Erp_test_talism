export const USER_ROLES = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  USER: 'user',
});

export const USER_ROLE_LIST = Object.freeze(Object.values(USER_ROLES));

export const USER_STATUSES = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
});

export const USER_STATUS_LIST = Object.freeze(Object.values(USER_STATUSES));
