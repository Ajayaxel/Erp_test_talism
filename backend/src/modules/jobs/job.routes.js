import { Router } from 'express';
import { USER_ROLES } from '../../constants/index.js';
import { authorizeRoles, requireAuth, validate } from '../../middlewares/index.js';
import * as jobController from './job.controller.js';
import { validateJobLookupParams, validateTriggerJob } from './job.validation.js';

const router = Router();

router.use(requireAuth, authorizeRoles(USER_ROLES.SUPER_ADMIN));

router.get('/overview', jobController.getJobsOverview);
router.get('/:queue/:id', validate(validateJobLookupParams), jobController.getJobStatus);
router.post('/trigger', validate(validateTriggerJob), jobController.triggerJob);

export default router;
