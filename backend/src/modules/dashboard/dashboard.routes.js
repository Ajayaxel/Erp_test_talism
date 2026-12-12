import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth } from '../../middlewares/index.js';
import * as dashboardController from './dashboard.controller.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/admin',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  dashboardController.getAdminDashboard
);
router.get('/user', dashboardController.getUserDashboard);

export default router;
