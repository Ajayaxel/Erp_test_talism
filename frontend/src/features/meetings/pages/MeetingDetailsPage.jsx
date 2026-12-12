import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Clock,
  ShieldAlert,
  Users,
  Video,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, Skeleton } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useSocket } from '../../../context/SocketContext';
import { useToast } from '../../../context/ToastContext';
import { formatDate, formatTime } from '../../../utils/formatters';
import { formatCallDuration } from '../../calls/utils/callHelpers';
import { MeetingRoom } from '../components/MeetingRoom';
import { meetingApi } from '../services/meetingApi';

export function MeetingDetailsPage() {
  const { meetingId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isSuperAdmin } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();

  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [livekitSession, setLivekitSession] = useState(null);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [endingAll, setEndingAll] = useState(false);

  const loadMeeting = useCallback(async () => {
    setLoading(true);
    try {
      const res = await meetingApi.getById(meetingId);
      setMeeting(res.data);
    } catch (err) {
      toast.error(err.message);
      navigate('/meetings');
    } finally {
      setLoading(false);
    }
  }, [meetingId, navigate, toast]);

  useEffect(() => {
    loadMeeting();
  }, [loadMeeting]);

  const handleJoinMeeting = useCallback(async () => {
    setJoining(true);
    try {
      const res = await meetingApi.join(meetingId);
      setMeeting(res.data.meeting);
      setLivekitSession(res.data.livekit);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setJoining(false);
    }
  }, [meetingId, toast]);

  useEffect(() => {
    if (
      searchParams.get('join') === '1' &&
      meeting &&
      meeting.status !== 'ended' &&
      !livekitSession
    ) {
      setSearchParams({}, { replace: true });
      handleJoinMeeting();
    }
  }, [handleJoinMeeting, livekitSession, meeting, searchParams, setSearchParams]);

  useEffect(() => {
    if (!socket) return undefined;

    const handleUpdated = ({ meeting: updated } = {}) => {
      if (String(updated?._id) === String(meetingId)) {
        setMeeting(updated);
      }
    };

    const handleEnded = ({ meeting: ended } = {}) => {
      if (String(ended?._id) === String(meetingId)) {
        setMeeting(ended);
        setLivekitSession(null);
        toast.info('Meeting ended by host');
      }
    };

    socket.on('meeting:updated', handleUpdated);
    socket.on('meeting:ended', handleEnded);
    return () => {
      socket.off('meeting:updated', handleUpdated);
      socket.off('meeting:ended', handleEnded);
    };
  }, [meetingId, socket, toast]);

  const handleLeaveMeeting = async () => {
    setLeaving(true);
    try {
      const res = await meetingApi.leave(meetingId);
      setMeeting(res.data);
      toast.info('You left the meeting');
    } catch {
      // Ignore already-ended meeting
    } finally {
      setLivekitSession(null);
      setLeaving(false);
    }
  };

  const handleEndForAll = async () => {
    setEndingAll(true);
    try {
      const res = await meetingApi.end(meetingId);
      setMeeting(res.data);
      setLivekitSession(null);
      toast.success('Meeting ended for all participants');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEndingAll(false);
    }
  };

  if (loading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!meeting) return null;

  const isHost =
    String(meeting.host?._id || meeting.host) === String(user?._id) || isSuperAdmin;

  if (livekitSession?.token && meeting.status !== 'ended') {
    return (
      <MeetingRoom
        meeting={meeting}
        livekit={livekitSession}
        currentUserId={user?._id}
        isHost={isHost}
        onLeave={handleLeaveMeeting}
        onEndForAll={handleEndForAll}
        leaving={leaving}
        endingAll={endingAll}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/meetings')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition hover:text-brand"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to group meetings
          </button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {meeting.title}
            </h1>
            <Badge tone="lavender" label={meeting.meetingCode} />
            <Badge
              value={meeting.status === 'active' ? 'ongoing' : meeting.status}
              label={
                meeting.status === 'active'
                  ? 'Live Now'
                  : meeting.status === 'scheduled'
                    ? 'Scheduled'
                    : 'Ended'
              }
            />
          </div>
          {meeting.description ? (
            <p className="mt-1 text-sm text-ink-secondary">{meeting.description}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {meeting.status !== 'ended' ? (
            <>
              <Button onClick={handleJoinMeeting} disabled={joining}>
                <Video className="h-4 w-4" />
                {joining ? 'Connecting...' : 'Join meeting'}
              </Button>
              {isHost ? (
                <Button variant="danger" onClick={handleEndForAll} disabled={endingAll}>
                  <ShieldAlert className="h-4 w-4" />
                  {endingAll ? 'Ending...' : 'End for all'}
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Meeting info" className="lg:col-span-1">
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <Avatar user={meeting.host} size="lg" />
              <div>
                <p className="text-[11px] text-ink-muted">Host</p>
                <p className="font-semibold text-ink-primary">{meeting.host?.name}</p>
                <p className="text-[11px] text-ink-muted">{meeting.host?.email}</p>
              </div>
            </div>

            <div className="space-y-2 border-t border-subtle pt-3">
              <p className="flex items-center gap-2 text-ink-secondary">
                <CalendarClock className="h-4 w-4 text-brand" />
                <span>
                  Created: {formatDate(meeting.createdAt)} at {formatTime(meeting.createdAt)}
                </span>
              </p>
              {meeting.scheduledFor ? (
                <p className="flex items-center gap-2 text-ink-secondary">
                  <Clock className="h-4 w-4 text-brand" />
                  <span>
                    Scheduled: {formatDate(meeting.scheduledFor)} at {formatTime(meeting.scheduledFor)}
                  </span>
                </p>
              ) : null}
              {meeting.status === 'ended' ? (
                <p className="flex items-center gap-2 font-medium text-ink-primary">
                  <Clock className="h-4 w-4 text-success" />
                  <span>Duration: {formatCallDuration(meeting.durationSeconds)}</span>
                </p>
              ) : null}
            </div>
          </div>
        </Card>

        <Card title={`Participants & Invites (${(meeting.invitedUsers || []).length + 1})`} className="lg:col-span-2">
          <div className="space-y-4">
            {(meeting.participants || []).length > 0 ? (
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  Attendance log
                </h4>
                <div className="divide-y divide-subtle rounded-2xl border border-subtle">
                  {meeting.participants.map((p, idx) => (
                    <div
                      key={p.user?._id || idx}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <Avatar user={p.user} size="md" />
                        <div>
                          <p className="font-semibold text-ink-primary">{p.user?.name || 'User'}</p>
                          <p className="text-[11px] capitalize text-ink-muted">{p.role}</p>
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-ink-muted">
                        <p>Joined: {formatTime(p.joinedAt)}</p>
                        <p>{p.leftAt ? `Left: ${formatTime(p.leftAt)}` : 'Active'}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <Users className="h-3.5 w-3.5" />
                Invited employees ({(meeting.invitedUsers || []).length})
              </h4>
              {(meeting.invitedUsers || []).length === 0 ? (
                <p className="text-xs text-ink-muted">No additional employees invited yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {meeting.invitedUsers.map((inv) => (
                    <div
                      key={inv._id}
                      className="inline-flex items-center gap-2 rounded-full border border-subtle bg-surface-muted/40 py-1 pr-3 pl-1.5 text-xs"
                    >
                      <Avatar user={inv} size="sm" />
                      <span className="font-medium text-ink-primary">{inv.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
