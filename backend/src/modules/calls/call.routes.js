import { Router } from 'express';
import { requireAuth, validate } from '../../middlewares/index.js';
import * as callController from './call.controller.js';
import {
  validateCallIdParam,
  validateInitiateCall,
  validateListCallsQuery,
  validateRejectCall,
} from './call.validation.js';

const router = Router();

router.use(requireAuth);

router.get('/directory', callController.getDirectory);
router.get('/history', validate(validateListCallsQuery), callController.getHistory);
router.get('/missed', callController.getMissed);
router.post('/initiate', validate(validateInitiateCall), callController.initiate);
router.post('/:callId/accept', validate(validateCallIdParam), callController.accept);
router.post('/:callId/reject', validate(validateRejectCall), callController.reject);
router.post('/:callId/end', validate(validateCallIdParam), callController.end);
router.post('/:callId/token', validate(validateCallIdParam), callController.getToken);
router.get('/:callId', validate(validateCallIdParam), callController.getCallDetails);

export default router;
