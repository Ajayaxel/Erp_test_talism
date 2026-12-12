import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import {
  authorizeRoles,
  requireAuth,
  uploadTaskAttachment,
  validate,
} from '../../middlewares/index.js';
import * as taskController from './task.controller.js';
import {
  validateAddComment,
  validateAttachmentIdParam,
  validateCalendarQuery,
  validateCreateTask,
  validateListTasksQuery,
  validateReviewTask,
  validateTaskIdParam,
  validateUpdateTask,
  validateUpdateTaskProgress,
  validateUpdateTaskStatus,
} from './task.validation.js';

const router = Router();

router.use(requireAuth);

router.get('/my-tasks', validate(validateListTasksQuery), taskController.getMyTasks);
router.get('/calendar', validate(validateCalendarQuery), taskController.getCalendar);

router
  .route('/')
  .get(authorizeRoles(USER_ROLES.SUPER_ADMIN), validate(validateListTasksQuery), taskController.getTasks)
  .post(authorizeRoles(USER_ROLES.SUPER_ADMIN), validate(validateCreateTask), taskController.createTask);

router
  .route('/:id')
  .get(validate(validateTaskIdParam), taskController.getTask)
  .put(authorizeRoles(USER_ROLES.SUPER_ADMIN), validate(validateUpdateTask), taskController.updateTask)
  .delete(
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validate(validateTaskIdParam),
    taskController.deleteTask
  );

router.patch('/:id/status', validate(validateUpdateTaskStatus), taskController.updateTaskStatus);
router.patch(
  '/:id/progress',
  validate(validateUpdateTaskProgress),
  taskController.updateTaskProgress
);
router.patch(
  '/:id/review',
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  validate(validateReviewTask),
  taskController.reviewTask
);
router.post('/:id/comments', validate(validateAddComment), taskController.addComment);
router.post(
  '/:id/attachments',
  validate(validateTaskIdParam),
  uploadTaskAttachment,
  taskController.addAttachment
);
router.delete(
  '/:id/attachments/:attachmentId',
  validate(validateAttachmentIdParam),
  taskController.removeAttachment
);

export default router;
