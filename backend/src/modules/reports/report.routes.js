import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as reportController from './report.controller.js';
import { validateReportExport, validateReportFilters } from './report.validation.js';

const router = Router();

router.use(requireAuth, authorizeRoles(USER_ROLES.SUPER_ADMIN));

router.get(
  '/overview',
  validate(validateReportFilters),
  reportController.getAnalyticsOverview
);

router.post(
  '/export',
  validate(validateReportExport),
  reportController.exportReportInBackground
);

export default router;
