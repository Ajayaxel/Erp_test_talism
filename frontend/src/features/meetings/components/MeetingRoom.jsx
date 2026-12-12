import { useMemo, useRef, useState } from 'react';
import {
  isTrackReference,
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  useConnectionState,
  useParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/components-react';
import { ConnectionState, Track } from 'livekit-client';
import { Mic, MicOff, MonitorUp, Users, Video } from 'lucide-react';
import { Avatar, Badge } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { CallStatusIndicator } from '../../calls/components/CallStatusIndicator';
import { CallTimer } from '../../calls/components/CallTimer';
import { MeetingControls } from './MeetingControls';
import { MeetingParticipants } from './MeetingParticipants';

function MeetingVideoTile({ participant, trackRef, avatarUrl = '', isSelf = false }) {
  const hasLiveVideo =
    trackRef && isTrackReference(trackRef) && !trackRef.publication?.isMuted;
  const isScreen = trackRef?.source === Track.Source.ScreenShare;

  return (
    <div
      className={`relative flex min-h-52 items-center justify-center overflow-hidden rounded-2xl border bg-ink-primary/95 ${
        participant.isSpeaking ? 'border-brand ring-2 ring-brand/40' : 'border-subtle/30'
      }`}
    >
      {hasLiveVideo ? (
        <VideoTrack
          trackRef={trackRef}
          className={`h-full w-full ${isScreen ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-5 text-center">
          <Avatar
            name={participant.name}
            avatarUrl={avatarUrl}
            size="3xl"
            tone={participant.isSpeaking ? 'brand' : 'soft'}
          />
          <p className="mt-2.5 text-xs text-surface/75">Camera off</p>
        </div>
      )}

      <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-primary/75 px-2.5 py-1 text-xs font-medium text-surface backdrop-blur-sm">
          {isScreen ? <MonitorUp className="h-3.5 w-3.5 text-brand" /> : null}
          <span className="truncate">
            {participant.name || 'Participant'} {isSelf ? '(You)' : ''}
            {isScreen ? ' • Screen' : ''}
          </span>
        </span>
        <span
          className={`rounded-lg p-1.5 backdrop-blur-sm ${
            participant.isMicrophoneEnabled
              ? 'bg-ink-primary/75 text-success'
              : 'bg-danger/90 text-surface'
          }`}
        >
          {participant.isMicrophoneEnabled ? (
            <Mic className="h-3.5 w-3.5" />
          ) : (
            <MicOff className="h-3.5 w-3.5" />
          )}
        </span>
      </div>
    </div>
  );
}

function MeetingRoomInner({
  meeting,
  currentUserId,
  isHost,
  mediaError,
  onLeave,
  onEndForAll,
  leaving,
  endingAll,
}) {
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  const connectionState = useConnectionState();
  const participants = useParticipants();
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: false },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]);

  const avatarLookup = useMemo(() => {
    const map = new Map();
    if (meeting?.host?._id) map.set(String(meeting.host._id), meeting.host.avatarUrl);
    for (const u of meeting?.invitedUsers || []) {
      if (u?._id) map.set(String(u._id), u.avatarUrl);
    }
    for (const p of meeting?.participants || []) {
      if (p?.user?._id) map.set(String(p.user._id), p.user.avatarUrl);
    }
    return map;
  }, [meeting]);

  const mappedParticipants = useMemo(
    () =>
      participants.map((p) => ({
        identity: p.identity,
        name: p.name || 'Participant',
        avatarUrl: avatarLookup.get(String(p.identity)) || '',
        isSpeaking: p.isSpeaking,
        isMicrophoneEnabled: p.isMicrophoneEnabled,
        isCameraEnabled: p.isCameraEnabled,
        showVideoState: true,
        connectionQuality: p.connectionQuality,
      })),
    [avatarLookup, participants]
  );

  const screenShareTrack = tracks.find(
    (t) => t.source === Track.Source.ScreenShare && !t.publication?.isMuted
  );

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const statusKey =
    connectionState === ConnectionState.Reconnecting
      ? 'reconnecting'
      : connectionState === ConnectionState.Connecting
        ? 'connecting'
        : 'ongoing';

  return (
    <div
      ref={containerRef}
      className="flex h-[calc(100vh-8rem)] min-h-120 flex-col overflow-hidden rounded-3xl border border-subtle bg-surface shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Video className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-ink-primary">{meeting.title}</h2>
              <Badge tone="lavender" label={meeting.meetingCode} />
            </div>
            <p className="text-[11px] text-ink-muted">Host: {meeting.host?.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <CallTimer
            startedAt={meeting.startedAt || meeting.createdAt}
            className="rounded-lg bg-surface-muted px-2.5 py-1 text-ink-primary"
          />
          <CallStatusIndicator status={statusKey} />
          <button
            type="button"
            onClick={() => setShowSidebar((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showSidebar
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-subtle bg-surface text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>{participants.length}</span>
          </button>
        </div>
      </header>

      {mediaError ? (
        <div className="mx-4 mt-3 rounded-xl border border-danger/25 bg-danger-bg px-4 py-2 text-xs text-danger">
          {mediaError}
        </div>
      ) : null}

      <div className="flex justify-center pt-2">
        <StartAudio
          label="Enable meeting audio"
          className="rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-surface"
        />
      </div>

      <div className="flex min-h-0 flex-1 gap-4 p-4">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          {screenShareTrack ? (
            <div className="min-h-72 flex-1">
              <MeetingVideoTile
                participant={screenShareTrack.participant}
                trackRef={screenShareTrack}
                avatarUrl={avatarLookup.get(String(screenShareTrack.participant.identity)) || ''}
                isSelf={String(screenShareTrack.participant.identity) === String(currentUserId)}
              />
            </div>
          ) : null}

          <div
            className={`grid flex-1 gap-4 ${
              screenShareTrack
                ? 'grid-cols-2 sm:grid-cols-3'
                : participants.length <= 1
                  ? 'grid-cols-1'
                  : participants.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {mappedParticipants.map((p) => {
              const pObj = participants.find((item) => item.identity === p.identity);
              const camTrack = tracks.find(
                (t) =>
                  t.participant.identity === p.identity && t.source === Track.Source.Camera
              );
              return (
                <MeetingVideoTile
                  key={p.identity}
                  participant={pObj || p}
                  trackRef={camTrack}
                  avatarUrl={p.avatarUrl}
                  isSelf={String(p.identity) === String(currentUserId)}
                />
              );
            })}
          </div>
        </div>

        {showSidebar ? (
          <aside className="hidden w-72 shrink-0 overflow-y-auto rounded-2xl border border-subtle bg-canvas/60 p-4 lg:block">
            <MeetingParticipants
              liveParticipants={mappedParticipants}
              meeting={meeting}
              localIdentity={currentUserId}
            />
          </aside>
        ) : null}
      </div>

      <footer className="border-t border-subtle bg-surface px-4 py-3">
        <MeetingControls
          isHost={isHost}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onLeave={onLeave}
          onEndForAll={onEndForAll}
          leaving={leaving}
          endingAll={endingAll}
        />
      </footer>
    </div>
  );
}

export function MeetingRoom({
  meeting,
  livekit,
  currentUserId,
  isHost,
  onLeave,
  onEndForAll,
  leaving,
  endingAll,
}) {
  const toast = useToast();
  const [mediaError, setMediaError] = useState('');

  if (!livekit?.token || !meeting) return null;

  return (
    <LiveKitRoom
      serverUrl={livekit.url}
      token={livekit.token}
      connect
      audio
      video
      onMediaDeviceFailure={(failure) => {
        const msg = `Microphone/camera access failed (${failure || 'permission denied'}).`;
        setMediaError(msg);
        toast.error(msg);
      }}
      onError={(err) => {
        setMediaError(err?.message || 'Connection interrupted');
      }}
    >
      <RoomAudioRenderer />
      <MeetingRoomInner
        meeting={meeting}
        currentUserId={currentUserId}
        isHost={isHost}
        mediaError={mediaError}
        onLeave={onLeave}
        onEndForAll={onEndForAll}
        leaving={leaving}
        endingAll={endingAll}
      />
    </LiveKitRoom>
  );
}
