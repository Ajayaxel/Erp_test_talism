import { useEffect, useState } from 'react';
import { useLocalParticipant, useRoomContext } from '@livekit/components-react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorUp,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { useToast } from '../../../context/ToastContext';

export function CallControls({
  allowVideo = false,
  allowScreenShare = false,
  isFullscreen = false,
  onToggleFullscreen,
  onEndCall,
  ending = false,
  endLabel = 'End call',
}) {
  const toast = useToast();
  const room = useRoomContext();
  const {
    localParticipant,
    isMicrophoneEnabled,
    isCameraEnabled,
    isScreenShareEnabled,
  } = useLocalParticipant();

  const [audioOutputs, setAudioOutputs] = useState([]);
  const [selectedSpeaker, setSelectedSpeaker] = useState('');
  const [busyAction, setBusyAction] = useState('');

  useEffect(() => {
    let active = true;
    const loadSpeakers = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const outputs = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId);
        if (active) {
          setAudioOutputs(outputs);
          if (!selectedSpeaker && outputs[0]) {
            setSelectedSpeaker(outputs[0].deviceId);
          }
        }
      } catch {
        // Ignore device enumeration issues on restricted browsers
      }
    };
    loadSpeakers();
    return () => {
      active = false;
    };
  }, [selectedSpeaker]);

  const handleToggleMic = async () => {
    if (!localParticipant) return;
    setBusyAction('mic');
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch (err) {
      toast.error(err?.message || 'Microphone permission is blocked or unavailable');
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleCamera = async () => {
    if (!localParticipant) return;
    setBusyAction('camera');
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch (err) {
      toast.error(err?.message || 'Camera permission is blocked or unavailable');
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleScreenShare = async () => {
    if (!localParticipant) return;
    setBusyAction('screen');
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch (err) {
      toast.error(err?.message || 'Screen sharing was cancelled or is unsupported');
    } finally {
      setBusyAction('');
    }
  };

  const handleSpeakerChange = async (deviceId) => {
    setSelectedSpeaker(deviceId);
    try {
      if (room?.switchActiveDevice) {
        await room.switchActiveDevice('audiooutput', deviceId);
      }
    } catch {
      toast.error('Unable to switch speaker output on this browser');
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
      <button
        type="button"
        onClick={handleToggleMic}
        disabled={busyAction === 'mic'}
        className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
          isMicrophoneEnabled
            ? 'border-subtle bg-surface text-ink-primary hover:bg-surface-muted'
            : 'border-danger/30 bg-danger-bg text-danger'
        }`}
        title={isMicrophoneEnabled ? 'Mute microphone' : 'Unmute microphone'}
      >
        {isMicrophoneEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
        <span className="hidden sm:inline">{isMicrophoneEnabled ? 'Mute' : 'Unmuted Off'}</span>
      </button>

      {allowVideo ? (
        <button
          type="button"
          onClick={handleToggleCamera}
          disabled={busyAction === 'camera'}
          className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
            isCameraEnabled
              ? 'border-subtle bg-surface text-ink-primary hover:bg-surface-muted'
              : 'border-danger/30 bg-danger-bg text-danger'
          }`}
          title={isCameraEnabled ? 'Turn off camera' : 'Turn on camera'}
        >
          {isCameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
          <span className="hidden sm:inline">{isCameraEnabled ? 'Camera' : 'Cam Off'}</span>
        </button>
      ) : null}

      {allowScreenShare ? (
        <button
          type="button"
          onClick={handleToggleScreenShare}
          disabled={busyAction === 'screen'}
          className={`flex h-11 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition ${
            isScreenShareEnabled
              ? 'border-brand bg-brand-soft text-brand'
              : 'border-subtle bg-surface text-ink-primary hover:bg-surface-muted'
          }`}
          title={isScreenShareEnabled ? 'Stop sharing screen' : 'Share screen'}
        >
          <MonitorUp className="h-4 w-4" />
          <span className="hidden sm:inline">{isScreenShareEnabled ? 'Sharing' : 'Share'}</span>
        </button>
      ) : null}

      {audioOutputs.length > 0 ? (
        <label className="hidden h-11 items-center gap-1.5 rounded-xl border border-subtle bg-surface px-2.5 text-xs text-ink-secondary sm:inline-flex">
          <Volume2 className="h-4 w-4 text-ink-muted" />
          <select
            value={selectedSpeaker}
            onChange={(e) => handleSpeakerChange(e.target.value)}
            className="max-w-32 bg-transparent text-xs text-ink-primary focus:outline-none"
            aria-label="Speaker output device"
          >
            {audioOutputs.map((dev, idx) => (
              <option key={dev.deviceId} value={dev.deviceId}>
                {dev.label || `Speaker ${idx + 1}`}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {onToggleFullscreen ? (
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-subtle bg-surface text-ink-secondary transition hover:bg-surface-muted hover:text-ink-primary"
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      ) : null}

      <button
        type="button"
        onClick={onEndCall}
        disabled={ending}
        className="flex h-11 items-center gap-2 rounded-xl bg-danger px-4 text-xs font-semibold text-surface transition hover:opacity-90 disabled:opacity-60"
        title={endLabel}
      >
        <PhoneOff className="h-4 w-4" />
        <span>{ending ? 'Ending...' : endLabel}</span>
      </button>
    </div>
  );
}
