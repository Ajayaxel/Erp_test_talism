import { Badge } from '../../../components/ui';
import { ParticipantList } from '../../calls/components/ParticipantList';

export function MeetingParticipants({
  liveParticipants = [],
  meeting,
  localIdentity = '',
}) {
  const hostId = String(meeting?.host?._id || meeting?.host || '');
  const userLookup = new Map();

  if (meeting?.host?._id) userLookup.set(String(meeting.host._id), meeting.host);
  for (const inv of meeting?.invitedUsers || []) {
    if (inv?._id) userLookup.set(String(inv._id), inv);
  }
  for (const part of meeting?.participants || []) {
    if (part?.user?._id) userLookup.set(String(part.user._id), part.user);
  }

  const enriched = liveParticipants.map((p) => {
    const matched = userLookup.get(String(p.identity));
    const isHost = String(p.identity) === hostId;
    return {
      ...p,
      avatarUrl: matched?.avatarUrl || '',
      connectionQuality: isHost ? 'Host' : p.connectionQuality,
    };
  });

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            In room ({enriched.length})
          </h4>
          <Badge tone="lavender" label={meeting?.meetingCode || 'Live'} />
        </div>
        <ParticipantList participants={enriched} localIdentity={localIdentity} />
      </div>

      {(meeting?.invitedUsers || []).length > 0 ? (
        <div className="border-t border-subtle pt-3">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Invited ({meeting.invitedUsers.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {meeting.invitedUsers.map((u) => (
              <span
                key={u._id}
                className="rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-medium text-ink-secondary"
              >
                {u.name}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
