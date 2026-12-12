import { Router } from 'express';
import { requireAuth, uploadAvatar, validate } from '../../middlewares/index.js';
import * as authController from './auth.controller.js';
import {
  validateChangePassword,
  validateLogin,
  validateUpdateProfile,
} from './auth.validation.js';

const router = Router();

router.post('/login', validate(validateLogin), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.getMe);
router.put('/profile', requireAuth, validate(validateUpdateProfile), authController.updateProfile);
router.post('/profile/avatar', requireAuth, uploadAvatar, authController.uploadAvatar);
router.post(
  '/change-password',
  requireAuth,
  validate(validateChangePassword),
  authController.changePassword
);

export default router;
