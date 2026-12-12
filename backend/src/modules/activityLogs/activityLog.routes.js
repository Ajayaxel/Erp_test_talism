import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as activityLogController from './activityLog.controller.js';
import { validateListActivityLogsQuery } from './activityLog.validation.js';

const router = Router();

router.use(requireAuth, authorizeRoles(USER_ROLES.SUPER_ADMIN));

router.get('/', validate(validateListActivityLogsQuery), activityLogController.getActivityLogs);

export default router;
