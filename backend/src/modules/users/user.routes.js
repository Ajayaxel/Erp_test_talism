import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as userController from './user.controller.js';
import {
  validateBulkImportUsers,
  validateCreateUser,
  validateListUsersQuery,
  validateUpdateUser,
  validateUpdateUserStatus,
  validateUserIdParam,
} from './user.validation.js';

const router = Router();

router.use(requireAuth, authorizeRoles(USER_ROLES.SUPER_ADMIN));

router
  .route('/')
  .get(validate(validateListUsersQuery), userController.getUsers)
  .post(validate(validateCreateUser), userController.createUser);

router.post(
  '/bulk-import',
  validate(validateBulkImportUsers),
  userController.bulkImportUsers
);

router
  .route('/:id')
  .get(validate(validateUserIdParam), userController.getUser)
  .put(validate(validateUpdateUser), userController.updateUser)
  .patch(validate(validateUpdateUser), userController.updateUser)
  .delete(validate(validateUserIdParam), userController.deleteUser);

router.patch(
  '/:id/status',
  validate(validateUpdateUserStatus),
  userController.updateUserStatus
);

router.post(
  '/:id/reset-password',
  validate(validateUserIdParam),
  userController.resetPassword
);

export default router;
