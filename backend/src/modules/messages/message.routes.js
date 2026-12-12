import { Router } from 'express';
import { requireAuth, validate } from '../../middlewares/index.js';
import * as messageController from './message.controller.js';
import { validatePeerIdParam, validateSendMessage } from './message.validation.js';

const router = Router();

router.use(requireAuth);

router.get('/contacts', messageController.getContacts);
router.get('/unread-count', messageController.getUnreadCount);
router.get(
  '/conversations/:peerId',
  validate(validatePeerIdParam),
  messageController.getConversation
);
router.patch(
  '/conversations/:peerId/read',
  validate(validatePeerIdParam),
  messageController.markAsRead
);
router.post('/', validate(validateSendMessage), messageController.sendMessage);

export default router;
