import { useEffect } from 'react';
import { useSocket } from '../../../context/SocketContext';

export function useCallSocket({
  onIncomingCall,
  onCallAccepted,
  onCallRejected,
  onCallEnded,
  onCallMissed,
  onCallBusy,
}) {
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return undefined;

    if (onIncomingCall) socket.on('call:incoming', onIncomingCall);
    if (onCallAccepted) socket.on('call:accepted', onCallAccepted);
    if (onCallRejected) socket.on('call:rejected', onCallRejected);
    if (onCallEnded) socket.on('call:ended', onCallEnded);
    if (onCallMissed) socket.on('call:missed', onCallMissed);
    if (onCallBusy) socket.on('call:busy', onCallBusy);

    return () => {
      if (onIncomingCall) socket.off('call:incoming', onIncomingCall);
      if (onCallAccepted) socket.off('call:accepted', onCallAccepted);
      if (onCallRejected) socket.off('call:rejected', onCallRejected);
      if (onCallEnded) socket.off('call:ended', onCallEnded);
      if (onCallMissed) socket.off('call:missed', onCallMissed);
      if (onCallBusy) socket.off('call:busy', onCallBusy);
    };
  }, [
    socket,
    onIncomingCall,
    onCallAccepted,
    onCallRejected,
    onCallEnded,
    onCallMissed,
    onCallBusy,
  ]);
}
