import { useMemo, useRef, useState } from 'react';
import {
  isTrackReference,
  StartAudio,
  useConnectionState,
  useParticipants,
  useTracks,
  VideoTrack,
} from '@livekit/components-react';
import { ConnectionState, Track } from 'livekit-client';
import { Mic, MicOff, MonitorUp, Users, Video } from 'lucide-react';
import { Avatar } from '../../../components/ui';
import { CallControls } from './CallControls';
import { CallStatusIndicator } from './CallStatusIndicator';
import { CallTimer } from './CallTimer';
import { ParticipantList } from './ParticipantList';

function VideoTile({ participant, trackRef, isSelf = false, avatarUrl = '' }) {
  const hasLiveVideo =
    trackRef && isTrackReference(trackRef) && !trackRef.publication?.isMuted;
  const isScreen = trackRef?.source === Track.Source.ScreenShare;

  return (
    <div
      className={`relative flex min-h-56 items-center justify-center overflow-hidden rounded-2xl border bg-ink-primary/95 ${
        participant.isSpeaking ? 'border-brand ring-2 ring-brand/40' : 'border-subtle/30'
      }`}
    >
      {hasLiveVideo ? (
        <VideoTrack
          trackRef={trackRef}
          className={`h-full w-full ${isScreen ? 'object-contain' : 'object-cover'}`}
        />
      ) : (
        <div className="flex flex-col items-center justify-center p-6 text-center">
          <Avatar
            name={participant.name}
            avatarUrl={avatarUrl}
            size="3xl"
            tone={participant.isSpeaking ? 'brand' : 'soft'}
          />
          <p className="mt-3 text-xs font-medium text-surface/80">Camera is turned off</p>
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

export function VideoCallUI({
  call,
  peer,
  currentUserId,
  mediaError = '',
  onEndCall,
  ending = false,
}) {
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showParticipants, setShowParticipants] = useState(false);

  const connectionState = useConnectionState();
  const participants = useParticipants();
  const cameraTracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: false },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]);

  const screenShareTrack = cameraTracks.find(
    (t) => t.source === Track.Source.ScreenShare && !t.publication?.isMuted
  );

  const mappedParticipants = useMemo(
    () =>
      participants.map((p) => {
        const avatarUrl =
          String(p.identity) === String(call?.caller?._id)
            ? call?.caller?.avatarUrl
            : String(p.identity) === String(call?.receiver?._id)
              ? call?.receiver?.avatarUrl
              : '';
        return {
          identity: p.identity,
          name: p.name || peer?.name || 'Participant',
          avatarUrl,
          isSpeaking: p.isSpeaking,
          isMicrophoneEnabled: p.isMicrophoneEnabled,
          isCameraEnabled: p.isCameraEnabled,
          showVideoState: true,
          connectionQuality: p.connectionQuality,
        };
      }),
    [call?.caller, call?.receiver, participants, peer?.name]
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
      className="fixed inset-0 z-50 flex flex-col bg-canvas/95 backdrop-blur-md"
    >
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-subtle bg-surface px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
            <Video className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink-primary">
              Video call with {peer?.name || 'Teammate'}
            </h2>
            <p className="text-[11px] text-ink-muted">
              {peer?.department || peer?.email || 'LiveKit Encrypted Media'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <CallTimer
            startedAt={call?.answeredAt || call?.initiatedAt}
            className="rounded-lg bg-surface-muted px-2.5 py-1 text-ink-primary"
          />
          <CallStatusIndicator status={statusKey} />
          <button
            type="button"
            onClick={() => setShowParticipants((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              showParticipants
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
        <div className="mx-6 mt-3 rounded-xl border border-danger/25 bg-danger-bg px-4 py-2.5 text-xs font-medium text-danger">
          {mediaError}
        </div>
      ) : null}

      <div className="flex justify-center pt-2">
        <StartAudio
          label="Click to enable audio"
          className="rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-surface"
        />
      </div>

      {/* Main Media Area */}
      <div className="flex min-h-0 flex-1 gap-4 p-4 sm:p-6">
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
          {screenShareTrack ? (
            <div className="flex-1 min-h-72">
              <VideoTile
                participant={screenShareTrack.participant}
                trackRef={screenShareTrack}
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
                  : 'grid-cols-1 md:grid-cols-2'
            }`}
          >
            {mappedParticipants.map((p) => {
              const participantObj = participants.find((item) => item.identity === p.identity);
              const trackRef = cameraTracks.find(
                (t) =>
                  t.participant.identity === p.identity && t.source === Track.Source.Camera
              );
              return (
                <VideoTile
                  key={p.identity}
                  participant={participantObj || p}
                  trackRef={trackRef}
                  avatarUrl={p.avatarUrl}
                  isSelf={String(p.identity) === String(currentUserId)}
                />
              );
            })}
          </div>
        </div>

        {showParticipants ? (
          <aside className="hidden w-72 shrink-0 overflow-y-auto rounded-2xl border border-subtle bg-surface p-4 lg:block">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Participants ({participants.length})
            </h3>
            <ParticipantList participants={mappedParticipants} localIdentity={currentUserId} />
          </aside>
        ) : null}
      </div>

      {/* Footer Controls */}
      <footer className="shrink-0 border-t border-subtle bg-surface px-4 py-3.5 sm:px-6">
        <CallControls
          allowVideo
          allowScreenShare
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          onEndCall={onEndCall}
          ending={ending}
        />
      </footer>
    </div>
  );
}
