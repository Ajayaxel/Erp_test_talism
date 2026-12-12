import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { Avatar } from '../../../components/ui';

export function ParticipantList({ participants = [], localIdentity = '' }) {
  if (participants.length === 0) {
    return (
      <p className="py-3 text-center text-xs text-ink-muted">
        Waiting for participants to connect...
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {participants.map((p) => {
        const isSelf = String(p.identity) === String(localIdentity);
        return (
          <div
            key={p.identity}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 transition ${
              p.isSpeaking ? 'border-brand bg-brand-soft/60' : 'border-subtle bg-surface-muted/40'
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar
                name={p.name || 'Teammate'}
                avatarUrl={p.avatarUrl}
                size="md"
                tone={p.isSpeaking ? 'brand' : 'soft'}
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-ink-primary">
                  {p.name || 'Participant'} {isSelf ? '(You)' : ''}
                </p>
                <p className="text-[11px] text-ink-muted">
                  {p.isSpeaking ? 'Speaking...' : p.connectionQuality || 'Connected'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={`rounded-lg p-1 ${
                  p.isMicrophoneEnabled ? 'bg-success-bg text-success' : 'bg-danger-bg text-danger'
                }`}
                title={p.isMicrophoneEnabled ? 'Microphone on' : 'Muted'}
              >
                {p.isMicrophoneEnabled ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )}
              </span>

              {p.showVideoState ? (
                <span
                  className={`rounded-lg p-1 ${
                    p.isCameraEnabled ? 'bg-brand-soft text-brand' : 'bg-surface-muted text-ink-muted'
                  }`}
                  title={p.isCameraEnabled ? 'Camera on' : 'Camera off'}
                >
                  {p.isCameraEnabled ? (
                    <Video className="h-3.5 w-3.5" />
                  ) : (
                    <VideoOff className="h-3.5 w-3.5" />
                  )}
                </span>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
