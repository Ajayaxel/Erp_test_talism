import { CALL_STATUS_META } from '../utils/callHelpers';

const STATUS_STYLES = {
  ringing: 'bg-info-bg text-info',
  connecting: 'bg-warning-bg text-warning',
  ongoing: 'bg-success-bg text-success',
  reconnecting: 'bg-warning-bg text-warning',
  busy: 'bg-warning-bg text-warning',
  rejected: 'bg-danger-bg text-danger',
  missed: 'bg-danger-bg text-danger',
  completed: 'bg-surface-muted text-ink-secondary',
};

export function CallStatusIndicator({ status = 'ongoing', label }) {
  const displayLabel = label || CALL_STATUS_META[status] || status;
  const styleClass = STATUS_STYLES[status] || STATUS_STYLES.ongoing;
  const isLive = status === 'ongoing' || status === 'ringing' || status === 'reconnecting';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${styleClass}`}
    >
      <span
        className={`h-2 w-2 rounded-full bg-current ${isLive ? 'animate-pulse' : ''}`}
      />
      <span>{displayLabel}</span>
    </span>
  );
}
