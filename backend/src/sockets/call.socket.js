import mongoose from 'mongoose';
import { ACTIVE_CALL_STATUSES, CALL_STATUSES } from '../modules/calls/call.constants.js';
import { Call } from '../modules/calls/call.model.js';
import * as callService from '../modules/calls/call.service.js';
import { emitToUser } from '../socket/ioRegistry.js';

const disconnectTimers = new Map();

export const cancelDisconnectGrace = (userId) => {
  const key = String(userId);
  const existing = disconnectTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    disconnectTimers.delete(key);
  }
};

export const registerCallSocketHandlers = (socket, isUserConnected) => {
  const userId = String(socket.user._id);
  cancelDisconnectGrace(userId);

  socket.on('call:initiate', async (payload = {}, ack) => {
    try {
      const result = await callService.initiateCall(socket.user, {
        receiverId: payload.receiverId,
        callType: payload.callType,
      });
      if (typeof ack === 'function') ack({ success: true, data: result });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ success: false, message: err.message || 'Failed to initiate call' });
      }
    }
  });

  socket.on('call:accept', async (payload = {}, ack) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(payload.callId)) {
        throw new Error('Invalid callId');
      }
      const result = await callService.acceptCall(payload.callId, socket.user);
      if (typeof ack === 'function') ack({ success: true, data: result });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ success: false, message: err.message || 'Failed to accept call' });
      }
    }
  });

  socket.on('call:reject', async (payload = {}, ack) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(payload.callId)) {
        throw new Error('Invalid callId');
      }
      const call = await callService.rejectCall(payload.callId, socket.user, payload.reason);
      if (typeof ack === 'function') ack({ success: true, data: { call } });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ success: false, message: err.message || 'Failed to reject call' });
      }
    }
  });

  socket.on('call:busy', async (payload = {}, ack) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(payload.callId)) {
        throw new Error('Invalid callId');
      }
      const call = await Call.findOneAndUpdate(
        {
          _id: payload.callId,
          receiver: socket.user._id,
          status: CALL_STATUSES.RINGING,
        },
        {
          $set: {
            status: CALL_STATUSES.BUSY,
            endedAt: new Date(),
            endedBy: socket.user._id,
            endReason: 'Recipient busy',
          },
        },
        { new: true }
      )
        .populate('caller', 'name email role department designation avatarUrl')
        .populate('receiver', 'name email role department designation avatarUrl')
        .lean();

      if (!call) {
        throw new Error('Call is no longer ringing');
      }

      emitToUser(call.caller._id, 'call:busy', { call });
      emitToUser(call.receiver._id, 'call:busy', { call });
      if (typeof ack === 'function') ack({ success: true, data: { call } });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ success: false, message: err.message || 'Failed to mark busy' });
      }
    }
  });

  socket.on('call:end', async (payload = {}, ack) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(payload.callId)) {
        throw new Error('Invalid callId');
      }
      const call = await callService.endCall(payload.callId, socket.user, {
        reason: payload.reason,
      });
      if (typeof ack === 'function') ack({ success: true, data: { call } });
    } catch (err) {
      if (typeof ack === 'function') {
        ack({ success: false, message: err.message || 'Failed to end call' });
      }
    }
  });

  return () => {
    // Allow a brief grace period for browser refreshes / brief reconnects before ending active calls
    if (isUserConnected(userId)) return;

    cancelDisconnectGrace(userId);
    const timer = setTimeout(async () => {
      disconnectTimers.delete(userId);
      if (isUserConnected(userId)) return;

      try {
        const activeCalls = await Call.find({
          participants: userId,
          status: { $in: ACTIVE_CALL_STATUSES },
        })
          .select('_id')
          .lean();

        for (const c of activeCalls) {
          await callService.endCall(c._id, socket.user, {
            reason: 'Participant disconnected',
          });
        }
      } catch {
        // Ignore cleanup errors on shutdown
      }
    }, 10000);

    timer.unref?.();
    disconnectTimers.set(userId, timer);
  };
};
