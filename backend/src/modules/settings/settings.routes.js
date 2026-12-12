import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as settingsController from './settings.controller.js';
import { validateUpdateSettings } from './settings.validation.js';

const router = Router();

router.use(requireAuth, authorizeRoles(USER_ROLES.SUPER_ADMIN));

router
  .route('/')
  .get(settingsController.getSettings)
  .put(validate(validateUpdateSettings), settingsController.updateSettings);

export default router;
