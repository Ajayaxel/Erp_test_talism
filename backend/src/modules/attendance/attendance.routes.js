import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as attendanceController from './attendance.controller.js';
import {
  validateAttendanceNotes,
  validateCreateLeave,
  validateDailyQuery,
  validateLeaveIdParam,
  validateListLeavesQuery,
  validateMonthlyQuery,
  validateReportQuery,
  validateReviewLeave,
} from './attendance.validation.js';

const router = Router();

router.use(requireAuth);

// Employee self-service routes
router.get('/today', attendanceController.getMyToday);
router.post('/check-in', validate(validateAttendanceNotes), attendanceController.checkIn);
router.post('/check-out', validate(validateAttendanceNotes), attendanceController.checkOut);
router.get('/my-monthly', validate(validateMonthlyQuery), attendanceController.getMyMonthly);

router
  .route('/leaves')
  .get(
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validate(validateListLeavesQuery),
    attendanceController.getAllLeaves
  )
  .post(validate(validateCreateLeave), attendanceController.createLeave);

router.get('/leaves/my', validate(validateListLeavesQuery), attendanceController.getMyLeaves);
router.patch(
  '/leaves/:id/cancel',
  validate(validateLeaveIdParam),
  attendanceController.cancelMyLeave
);
router.patch(
  '/leaves/:id/review',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateReviewLeave),
  attendanceController.reviewLeave
);

// Super Admin monitoring & reports
router.get(
  '/daily',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateDailyQuery),
  attendanceController.getDaily
);
router.get(
  '/monthly',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateMonthlyQuery),
  attendanceController.getMonthlyOverview
);
router.get(
  '/late',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateMonthlyQuery),
  attendanceController.getLateArrivals
);
router.get(
  '/reports',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateReportQuery),
  attendanceController.getReports
);

export default router;
