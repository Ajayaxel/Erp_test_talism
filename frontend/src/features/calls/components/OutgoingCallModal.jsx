import { Phone, PhoneOff, Video } from 'lucide-react';
import { Avatar, Button } from '../../../components/ui';
import { CallStatusIndicator } from './CallStatusIndicator';

export function OutgoingCallModal({ call, onCancel, canceling = false }) {
  if (!call) return null;

  const isVideo = call.callType === 'video';
  const receiver = call.receiver || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-sm">
      <div className="animate-modal-pop w-full max-w-sm rounded-3xl border border-subtle bg-surface p-6 text-center shadow-2xl">
        <div className="mx-auto mb-3 flex w-fit items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-lavender-strong">
          {isVideo ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
          <span>Outgoing {isVideo ? 'video' : 'audio'} call</span>
        </div>

        <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 animate-pulse rounded-full bg-brand/20" />
          <Avatar
            user={receiver}
            size="3xl"
            tone="soft"
            className="relative z-10 border-2 border-brand/50"
          />
        </div>

        <h3 className="text-lg font-bold text-ink-primary">{receiver.name || 'Employee'}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">
          {receiver.designation || receiver.department || receiver.email}
        </p>

        <div className="mt-4 flex justify-center">
          <CallStatusIndicator status={call.status} label="Calling & ringing..." />
        </div>

        <div className="mt-6">
          <Button variant="danger" onClick={onCancel} disabled={canceling} className="w-full">
            <PhoneOff className="h-4 w-4" />
            {canceling ? 'Cancelling...' : 'Cancel call'}
          </Button>
        </div>
      </div>
    </div>
  );
}
