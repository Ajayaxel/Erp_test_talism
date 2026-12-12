import mongoose from 'mongoose';

export const validatePeerIdParam = (req) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.peerId)) {
    return [{ field: 'peerId', message: `Invalid value for peerId: ${req.params.peerId}` }];
  }
  return [];
};

export const validateSendMessage = (req) => {
  const errors = [];
  const { recipientId, text } = req.body || {};

  if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
    errors.push({ field: 'recipientId', message: 'Valid recipientId is required' });
  }

  if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 2000) {
    errors.push({ field: 'text', message: 'Message text must be between 1 and 2000 characters' });
  }

  return errors;
};
