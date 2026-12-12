import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { LiveKitRoom, RoomAudioRenderer } from '@livekit/components-react';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { AudioCallUI } from '../components/AudioCallUI';
import { IncomingCallModal } from '../components/IncomingCallModal';
import { OutgoingCallModal } from '../components/OutgoingCallModal';
import { VideoCallUI } from '../components/VideoCallUI';
import { useCallSocket } from '../hooks/useCallSocket';
import { callApi } from '../services/callApi';
import { formatCallDuration, getCallPeer, playRingTonePulse } from '../utils/callHelpers';

export const CallContext = createContext(null);

const ACTIVE_CALL_STORAGE_KEY = 'erp_active_call_id';

export function CallProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [callState, setCallState] = useState('idle');
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [livekitSession, setLivekitSession] = useState(null);
  const [mediaError, setMediaError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const stopRingtoneRef = useRef(null);
  const callStateRef = useRef('idle');
  const activeCallRef = useRef(null);
  const incomingCallRef = useRef(null);

  useEffect(() => {
    callStateRef.current = callState;
    activeCallRef.current = activeCall;
    incomingCallRef.current = incomingCall;
  }, [activeCall, callState, incomingCall]);

  const stopRingtone = useCallback(() => {
    if (stopRingtoneRef.current) {
      stopRingtoneRef.current();
      stopRingtoneRef.current = null;
    }
  }, []);

  const startRingtone = useCallback(() => {
    stopRingtone();
    stopRingtoneRef.current = playRingTonePulse();
  }, [stopRingtone]);

  const clearCallSession = useCallback(() => {
    stopRingtone();
    sessionStorage.removeItem(ACTIVE_CALL_STORAGE_KEY);
    setCallState('idle');
    setActiveCall(null);
    setIncomingCall(null);
    setLivekitSession(null);
    setMediaError('');
    setActionBusy(false);
  }, [stopRingtone]);

  // Restore ongoing call on browser reload if still active on the server
  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      clearCallSession();
      return;
    }

    const savedCallId = sessionStorage.getItem(ACTIVE_CALL_STORAGE_KEY);
    if (!savedCallId) return;

    let cancelled = false;
    const restoreCall = async () => {
      try {
        const res = await callApi.getById(savedCallId);
        const call = res.data;
        if (cancelled) return;

        if (call?.status === 'ongoing') {
          const tokenRes = await callApi.getToken(call._id);
          if (cancelled) return;
          setActiveCall(call);
          setLivekitSession(tokenRes.data);
          setCallState('ongoing');
        } else if (call?.status === 'ringing') {
          const isCaller = String(call.caller?._id || call.caller) === String(user._id);
          if (isCaller) {
            const tokenRes = await callApi.getToken(call._id);
            if (cancelled) return;
            setActiveCall(call);
            setLivekitSession(tokenRes.data);
            setCallState('outgoing');
          } else {
            setIncomingCall(call);
            setCallState('incoming');
          }
        } else {
          sessionStorage.removeItem(ACTIVE_CALL_STORAGE_KEY);
        }
      } catch {
        sessionStorage.removeItem(ACTIVE_CALL_STORAGE_KEY);
      }
    };

    restoreCall();
    return () => {
      cancelled = true;
    };
  }, [clearCallSession, isAuthenticated, user?._id]);

  // Socket lifecycle event handlers (reusing single Socket.IO connection)
  const onIncomingCall = useCallback(
    ({ call } = {}) => {
      if (!call || !user?._id) return;

      // Ignore events triggered by self or if user already busy in another active call
      if (String(call.caller?._id || call.caller) === String(user._id)) return;

      if (callStateRef.current !== 'idle' || activeCallRef.current || incomingCallRef.current) {
        callApi.reject(call._id, 'Recipient is currently in another call').catch(() => {});
        return;
      }

      sessionStorage.setItem(ACTIVE_CALL_STORAGE_KEY, call._id);
      setIncomingCall(call);
      setCallState('incoming');
      startRingtone();
    },
    [startRingtone, user?._id]
  );

  const onCallAccepted = useCallback(
    async ({ call } = {}) => {
      if (!call) return;

      // Close incoming ringing modal on any other browser tabs of the receiver
      if (
        incomingCallRef.current &&
        String(incomingCallRef.current._id) === String(call._id) &&
        String(call.receiver?._id || call.receiver) === String(user?._id)
      ) {
        stopRingtone();
        setIncomingCall(null);
      }

      if (activeCallRef.current && String(activeCallRef.current._id) === String(call._id)) {
        stopRingtone();
        setActiveCall(call);
        if (!livekitSession?.token) {
          try {
            const tokenRes = await callApi.getToken(call._id);
            setLivekitSession(tokenRes.data);
          } catch (err) {
            toast.error(err.message);
            clearCallSession();
            return;
          }
        }
        setCallState('ongoing');
      }
    },
    [clearCallSession, livekitSession?.token, stopRingtone, toast, user?._id]
  );

  const onCallRejected = useCallback(
    ({ call } = {}) => {
      if (!call) return;
      const matchesCurrent =
        String(activeCallRef.current?._id || '') === String(call._id) ||
        String(incomingCallRef.current?._id || '') === String(call._id);
      if (!matchesCurrent) return;

      clearCallSession();
      if (String(call.caller?._id || call.caller) === String(user?._id)) {
        toast.info(`${call.receiver?.name || 'Recipient'} declined your call`);
      }
    },
    [clearCallSession, toast, user?._id]
  );

  const onCallBusy = useCallback(
    ({ call } = {}) => {
      if (!call) return;
      if (String(activeCallRef.current?._id || '') === String(call._id)) {
        clearCallSession();
      }
      if (String(call.caller?._id || call.caller) === String(user?._id)) {
        toast.info(`${call.receiver?.name || 'Employee'} is currently on another call`);
      }
    },
    [clearCallSession, toast, user?._id]
  );

  const onCallMissed = useCallback(
    ({ call } = {}) => {
      if (!call) return;
      const matchesCurrent =
        String(activeCallRef.current?._id || '') === String(call._id) ||
        String(incomingCallRef.current?._id || '') === String(call._id);
      if (!matchesCurrent) return;

      clearCallSession();
      if (String(call.caller?._id || call.caller) === String(user?._id)) {
        toast.info(`No answer from ${call.receiver?.name || 'employee'}`);
      } else {
        toast.info(`Missed ${call.callType} call from ${call.caller?.name || 'teammate'}`);
      }
    },
    [clearCallSession, toast, user?._id]
  );

  const onCallEnded = useCallback(
    ({ call } = {}) => {
      if (!call) return;
      const matchesCurrent =
        String(activeCallRef.current?._id || '') === String(call._id) ||
        String(incomingCallRef.current?._id || '') === String(call._id);
      if (!matchesCurrent) return;

      const durationText =
        call.durationSeconds > 0 ? ` (${formatCallDuration(call.durationSeconds)})` : '';
      clearCallSession();
      toast.info(`Call ended${durationText}`);
    },
    [clearCallSession, toast]
  );

  useCallSocket({
    onIncomingCall,
    onCallAccepted,
    onCallRejected,
    onCallEnded,
    onCallMissed,
    onCallBusy,
  });

  const startCall = useCallback(
    async ({ receiverId, callType = 'audio' }) => {
      if (callStateRef.current !== 'idle') {
        toast.error('Please finish or cancel your current call first');
        return null;
      }

      setActionBusy(true);
      setMediaError('');
      try {
        const res = await callApi.initiate({ receiverId, callType });
        const { call, livekit, busy } = res.data || {};
        if (busy) {
          toast.info(`${call?.receiver?.name || 'Employee'} is currently busy`);
          return null;
        }
        sessionStorage.setItem(ACTIVE_CALL_STORAGE_KEY, call._id);
        setActiveCall(call);
        setLivekitSession(livekit);
        setCallState('outgoing');
        startRingtone();
        return call;
      } catch (err) {
        toast.error(err.message);
        return null;
      } finally {
        setActionBusy(false);
      }
    },
    [startRingtone, toast]
  );

  const acceptIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    setActionBusy(true);
    setMediaError('');
    try {
      const res = await callApi.accept(incomingCall._id);
      const { call, livekit } = res.data || {};
      stopRingtone();
      sessionStorage.setItem(ACTIVE_CALL_STORAGE_KEY, call._id);
      setIncomingCall(null);
      setActiveCall(call);
      setLivekitSession(livekit);
      setCallState('ongoing');
    } catch (err) {
      toast.error(err.message);
      clearCallSession();
    } finally {
      setActionBusy(false);
    }
  }, [clearCallSession, incomingCall, stopRingtone, toast]);

  const rejectIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    setActionBusy(true);
    try {
      await callApi.reject(incomingCall._id, 'Declined by recipient');
    } catch {
      // Ignore if call already expired
    } finally {
      clearCallSession();
    }
  }, [clearCallSession, incomingCall]);

  const endActiveCall = useCallback(async () => {
    const targetCall = activeCallRef.current || incomingCallRef.current;
    if (!targetCall) {
      clearCallSession();
      return;
    }

    setActionBusy(true);
    try {
      const res = await callApi.end(targetCall._id);
      const ended = res.data?.call;
      const durationText =
        ended?.durationSeconds > 0 ? ` (${formatCallDuration(ended.durationSeconds)})` : '';
      toast.info(`Call ended${durationText}`);
    } catch {
      // Ignore already-ended calls
    } finally {
      clearCallSession();
    }
  }, [clearCallSession, toast]);

  const contextValue = useMemo(
    () => ({
      callState,
      activeCall,
      incomingCall,
      isBusyInCall: callState !== 'idle',
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endActiveCall,
    }),
    [
      acceptIncomingCall,
      activeCall,
      callState,
      endActiveCall,
      incomingCall,
      rejectIncomingCall,
      startCall,
    ]
  );

  const peerMeta = getCallPeer(activeCall, user?._id);

  return (
    <CallContext.Provider value={contextValue}>
      {children}

      {callState === 'incoming' && incomingCall ? (
        <IncomingCallModal
          call={incomingCall}
          onAccept={acceptIncomingCall}
          onReject={rejectIncomingCall}
          processing={actionBusy}
        />
      ) : null}

      {callState === 'outgoing' && activeCall ? (
        <OutgoingCallModal
          call={activeCall}
          onCancel={endActiveCall}
          canceling={actionBusy}
        />
      ) : null}

      {callState === 'ongoing' && activeCall && livekitSession?.token ? (
        <LiveKitRoom
          serverUrl={livekitSession.url}
          token={livekitSession.token}
          connect
          audio
          video={activeCall.callType === 'video'}
          onMediaDeviceFailure={(failure) => {
            const msg = `Microphone/camera permission error (${failure || 'denied'}). Check browser permissions.`;
            setMediaError(msg);
            toast.error(msg);
          }}
          onError={(err) => {
            setMediaError(err?.message || 'LiveKit media connection interrupted');
          }}
        >
          <RoomAudioRenderer />
          {activeCall.callType === 'video' ? (
            <VideoCallUI
              call={activeCall}
              peer={peerMeta?.peer}
              currentUserId={user?._id}
              mediaError={mediaError}
              onEndCall={endActiveCall}
              ending={actionBusy}
            />
          ) : (
            <AudioCallUI
              call={activeCall}
              peer={peerMeta?.peer}
              currentUserId={user?._id}
              mediaError={mediaError}
              onEndCall={endActiveCall}
              ending={actionBusy}
            />
          )}
        </LiveKitRoom>
      ) : null}
    </CallContext.Provider>
  );
}
