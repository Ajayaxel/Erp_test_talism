const TONES = {
  success: 'bg-success-bg text-success',
  warning: 'bg-warning-bg text-warning',
  danger: 'bg-danger-bg text-danger',
  info: 'bg-info-bg text-info',
  lavender: 'bg-accent-soft text-lavender-strong',
  neutral: 'bg-surface-muted text-ink-secondary',
};

const VALUE_TONE_MAP = {
  completed: 'success',
  active: 'success',
  in_progress: 'lavender',
  assigned: 'info',
  cancelled: 'neutral',
  inactive: 'warning',
  low: 'neutral',
  medium: 'info',
  high: 'warning',
  urgent: 'danger',
  super_admin: 'lavender',
  user: 'neutral',
  present: 'success',
  late: 'warning',
  half_day: 'info',
  absent: 'danger',
  on_leave: 'lavender',
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  pending_review: 'warning',
  none: 'neutral',
  ringing: 'info',
  ongoing: 'success',
  missed: 'danger',
  busy: 'warning',
  scheduled: 'info',
  ended: 'neutral',
};

export function Badge({ label, tone, value, className = '' }) {
  const resolvedTone = tone || VALUE_TONE_MAP[value] || 'neutral';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        TONES[resolvedTone] || TONES.neutral
      } ${className}`}
    >
      {label}
    </span>
  );
}
