import { Router } from 'express';
import { requireAuth, validate } from '../../middlewares/index.js';
import * as meetingController from './meeting.controller.js';
import {
  validateCreateMeeting,
  validateListMeetingsQuery,
  validateMeetingIdParam,
} from './meeting.validation.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(validateListMeetingsQuery), meetingController.list)
  .post(validate(validateCreateMeeting), meetingController.create);

router.get('/:meetingId', validate(validateMeetingIdParam), meetingController.getOne);
router.post('/:meetingId/join', validate(validateMeetingIdParam), meetingController.join);
router.post('/:meetingId/leave', validate(validateMeetingIdParam), meetingController.leave);
router.post('/:meetingId/end', validate(validateMeetingIdParam), meetingController.end);
router.post('/:meetingId/token', validate(validateMeetingIdParam), meetingController.getToken);

export default router;
