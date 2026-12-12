import { Phone, PhoneOff, Video } from 'lucide-react';
import { Avatar, Button } from '../../../components/ui';

export function IncomingCallModal({ call, onAccept, onReject, processing = false }) {
  if (!call) return null;

  const isVideo = call.callType === 'video';
  const caller = call.caller || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/40 p-4 backdrop-blur-sm">
      <div className="animate-modal-pop w-full max-w-sm rounded-3xl border border-subtle bg-surface p-6 text-center shadow-2xl">
        <div className="mx-auto mb-4 flex w-fit items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
          {isVideo ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
          <span>Incoming {isVideo ? 'video' : 'audio'} call</span>
        </div>

        <div className="relative mx-auto my-4 flex h-24 w-24 items-center justify-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand/20" />
          <Avatar user={caller} size="3xl" tone="brand" className="relative z-10 border-2 border-brand" />
        </div>

        <h3 className="text-lg font-bold text-ink-primary">{caller.name || 'Teammate'}</h3>
        <p className="mt-0.5 text-xs text-ink-muted">
          {caller.designation || caller.department || caller.email}
        </p>

        <p className="mt-3 animate-pulse text-xs font-medium text-brand">Ringing...</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="danger" onClick={onReject} disabled={processing} className="w-full">
            <PhoneOff className="h-4 w-4" />
            Decline
          </Button>
          <Button onClick={onAccept} disabled={processing} className="w-full">
            {isVideo ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
            {processing ? 'Joining...' : 'Accept'}
          </Button>
        </div>
      </div>
    </div>
  );
}
