import { useMemo } from 'react';
import { StartAudio, useConnectionState, useParticipants } from '@livekit/components-react';
import { ConnectionState } from 'livekit-client';
import { Phone } from 'lucide-react';
import { Avatar } from '../../../components/ui';
import { CallControls } from './CallControls';
import { CallStatusIndicator } from './CallStatusIndicator';
import { CallTimer } from './CallTimer';
import { ParticipantList } from './ParticipantList';

export function AudioCallUI({
  call,
  peer,
  currentUserId,
  mediaError = '',
  onEndCall,
  ending = false,
}) {
  const connectionState = useConnectionState();
  const participants = useParticipants();

  const mappedParticipants = useMemo(
    () =>
      participants.map((p) => {
        const isPeer = peer && String(p.identity) === String(peer._id);
        return {
          identity: p.identity,
          name: p.name || (isPeer ? peer?.name : 'Participant'),
          avatarUrl: isPeer ? peer?.avatarUrl : call?.caller?._id === p.identity ? call?.caller?.avatarUrl : call?.receiver?.avatarUrl,
          isSpeaking: p.isSpeaking,
          isMicrophoneEnabled: p.isMicrophoneEnabled,
          showVideoState: false,
          connectionQuality: p.connectionQuality,
        };
      }),
    [call?.caller, call?.receiver, participants, peer]
  );

  const remoteSpeaking = participants.some(
    (p) => String(p.identity) !== String(currentUserId) && p.isSpeaking
  );

  const statusKey =
    connectionState === ConnectionState.Reconnecting
      ? 'reconnecting'
      : connectionState === ConnectionState.Connecting
        ? 'connecting'
        : 'ongoing';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-sm">
      <div className="animate-modal-pop w-full max-w-md rounded-3xl border border-subtle bg-surface p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-brand">
            <Phone className="h-4 w-4" />
            <span>Audio call</span>
          </div>
          <div className="flex items-center gap-2">
            <CallTimer startedAt={call?.answeredAt || call?.initiatedAt} className="text-ink-primary" />
            <CallStatusIndicator status={statusKey} />
          </div>
        </div>

        <div className="my-6 flex flex-col items-center text-center">
          <div className="relative flex h-24 w-24 items-center justify-center">
            {remoteSpeaking ? (
              <span className="absolute -inset-2 animate-ping rounded-full bg-brand/25" />
            ) : null}
            <Avatar
              user={peer}
              size="3xl"
              tone="brand"
              className={`relative z-10 border-2 ${
                remoteSpeaking ? 'border-success' : 'border-brand/40'
              }`}
            />
          </div>
          <h3 className="mt-3 text-lg font-bold text-ink-primary">{peer?.name || 'Teammate'}</h3>
          <p className="text-xs text-ink-muted">
            {peer?.designation || peer?.department || peer?.email}
          </p>
        </div>

        {mediaError ? (
          <div className="mb-4 rounded-xl border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger">
            {mediaError}
          </div>
        ) : null}

        <div className="mb-4 flex justify-center">
          <StartAudio
            label="Click to enable speaker audio"
            className="rounded-xl bg-brand px-3 py-1.5 text-xs font-semibold text-surface"
          />
        </div>

        <div className="mb-5 max-h-40 overflow-y-auto rounded-2xl border border-subtle bg-surface-muted/30 p-3">
          <ParticipantList participants={mappedParticipants} localIdentity={currentUserId} />
        </div>

        <CallControls onEndCall={onEndCall} ending={ending} />
      </div>
    </div>
  );
}
