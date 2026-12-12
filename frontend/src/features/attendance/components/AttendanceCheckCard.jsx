import { useEffect, useState } from 'react';
import { Clock, LogIn, LogOut } from 'lucide-react';
import { Badge, Button, Card } from '../../../components/ui';
import { formatMinutesToHours, formatTime, STATUS_LABELS } from '../../../utils/formatters';

export function AttendanceCheckCard({
  todayState,
  onCheckIn,
  onCheckOut,
  loading = false,
  action = null,
}) {
  const [nowText, setNowText] = useState(() => new Date().toLocaleTimeString());
  const [note, setNote] = useState('');

  useEffect(() => {
    const id = setInterval(() => setNowText(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);

  const record = todayState?.record;
  const shiftPolicy = todayState?.shiftPolicy;
  const isOnLeave = record?.status === 'on_leave';
  const checkedIn = Boolean(record?.checkIn);
  const checkedOut = Boolean(record?.checkOut);

  const handleCheckInClick = async () => {
    await onCheckIn(note);
    setNote('');
  };

  const handleCheckOutClick = async () => {
    await onCheckOut(note);
    setNote('');
  };

  return (
    <Card title="Today's attendance" action={action}>
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
            <Clock className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-semibold text-ink-primary tabular-nums">{nowText}</h2>
              {record ? (
                <Badge
                  value={record.status}
                  label={
                    record.isLate
                      ? `Late (${record.lateMinutes}m)`
                      : STATUS_LABELS[record.status] || record.status
                  }
                />
              ) : (
                <Badge tone="neutral" label="Not checked in" />
              )}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Shift start: {shiftPolicy?.workStartTime || '09:30'} (Grace:{' '}
              {shiftPolicy?.lateGraceMinutes ?? 15} mins) •{' '}
              {checkedIn
                ? `Checked in at ${formatTime(record.checkIn)}${
                    checkedOut ? ` • Checked out at ${formatTime(record.checkOut)}` : ''
                  }`
                : isOnLeave
                ? 'Approved leave scheduled for today'
                : 'Ready to start your shift'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!checkedOut && !isOnLeave ? (
            <input
              type="text"
              placeholder="Optional shift note..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-10 w-full rounded-xl border border-subtle bg-surface px-3.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none sm:w-56"
            />
          ) : null}

          {!checkedIn && !isOnLeave ? (
            <Button onClick={handleCheckInClick} disabled={loading}>
              <LogIn className="h-4 w-4" />
              {loading ? 'Checking in...' : 'Check In'}
            </Button>
          ) : null}

          {checkedIn && !checkedOut ? (
            <Button variant="danger" onClick={handleCheckOutClick} disabled={loading}>
              <LogOut className="h-4 w-4" />
              {loading ? 'Checking out...' : 'Check Out'}
            </Button>
          ) : null}

          {checkedOut ? (
            <span className="rounded-xl bg-success-bg px-3.5 py-2 text-xs font-semibold text-success">
              Shift completed ({formatMinutesToHours(record.workMinutes)})
            </span>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
