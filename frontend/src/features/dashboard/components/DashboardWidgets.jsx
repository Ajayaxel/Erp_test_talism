import { ArrowRight, Sparkles } from 'lucide-react';
import { Avatar, Card } from '../../../components/ui';
import { PRIORITY_LABELS } from '../../../utils/formatters';

const PRIORITY_BAR_CLASSES = {
  urgent: 'bg-danger',
  high: 'bg-warning',
  medium: 'bg-lavender',
  low: 'bg-success',
};

export function WeeklyActivityChart({ series = [] }) {
  const maxVal = Math.max(...series.map((item) => item.count), 4);

  return (
    <Card title="Tasks activity (last 6 days)">
      <div className="flex h-56 items-end justify-between gap-3 pt-4 sm:gap-5">
        {series.map((day, idx) => {
          const pct = Math.max(Math.round((day.count / maxVal) * 100), day.count > 0 ? 18 : 10);
          const isPeak = day.count === maxVal && day.count > 0;
          return (
            <div key={day.key || idx} className="flex flex-1 flex-col items-center gap-2.5">
              <div className="chart-bar-track relative flex h-44 w-full max-w-14 items-end overflow-hidden rounded-2xl">
                <div
                  className={`w-full rounded-2xl transition-all duration-300 ${
                    isPeak ? 'bg-lavender-bar' : 'bg-accent-soft'
                  }`}
                  style={{ height: `${pct}%` }}
                  title={`${day.label}: ${day.count} tasks`}
                />
              </div>
              <div className="text-center">
                <span className="block text-xs font-medium text-ink-secondary">{day.label}</span>
                <span className="block text-[11px] text-ink-muted tabular-nums">{day.count}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function PriorityDistributionCard({ items = [], total = 0 }) {
  return (
    <Card title="Task priority distribution">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.priority}
            className="flex items-center justify-between rounded-xl border border-subtle bg-surface-muted/40 px-4 py-3"
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`h-4 w-1 rounded-full ${
                  PRIORITY_BAR_CLASSES[item.priority] || 'bg-lavender'
                }`}
              />
              <div>
                <span className="text-xs font-medium text-ink-primary">
                  {PRIORITY_LABELS[item.priority] || item.priority}
                </span>
                <span className="ml-1.5 text-[11px] text-ink-muted">({item.percentage}%)</span>
              </div>
            </div>
            <span className="text-sm font-semibold text-ink-primary tabular-nums">{item.count}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-ink-muted">
        Total tracked tasks across priorities: <strong className="text-ink-primary">{total}</strong>
      </p>
    </Card>
  );
}

export function CompletionMeterCard({ title = 'Task completion rate', completionRate = 0, completed = 0, total = 0 }) {
  const segments = 32;
  const filled = Math.round((completionRate / 100) * segments);

  return (
    <Card
      title={title}
      action={
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg bg-surface-muted px-2.5 py-1 font-medium text-ink-secondary">
            Completed <strong className="text-success">{completed}/{total}</strong>
          </span>
          <span className="rounded-lg bg-accent-soft px-2.5 py-1 font-semibold text-lavender-strong">
            {completionRate}%
          </span>
        </div>
      }
    >
      <div className="rounded-2xl border border-subtle p-4">
        <div className="flex h-6 items-center justify-between gap-1">
          {Array.from({ length: segments }).map((_, idx) => (
            <span
              key={idx}
              className={`h-full flex-1 rounded-full transition-colors ${
                idx < filled ? 'bg-success' : 'bg-surface-muted'
              }`}
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between text-[11px] font-medium text-ink-muted">
          <span>0%</span>
          <span>50%</span>
          <span>100%</span>
        </div>
      </div>
    </Card>
  );
}

export function TeamPerformanceCard({ members = [], onViewAll }) {
  return (
    <Card
      title="Team workload"
      action={
        onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="rounded-xl border border-subtle px-3 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-surface-muted"
          >
            View all
          </button>
        ) : null
      }
    >
      {members.length === 0 ? (
        <p className="py-8 text-center text-xs text-ink-muted">
          Assign tasks to team members to see live workload metrics.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          {members.slice(0, 3).map((member) => (
            <div key={member._id} className="rounded-2xl border border-subtle p-4">
              <div className="mb-3 flex items-center gap-2.5">
                <Avatar user={member} size="lg" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink-primary">{member.name}</p>
                  <p className="truncate text-[11px] text-ink-muted">
                    {member.department || 'Operations'}
                  </p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-muted">Assigned</span>
                  <span className="font-semibold text-ink-primary tabular-nums">
                    {member.totalAssigned}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">In Progress</span>
                  <span className="font-semibold text-lavender-strong tabular-nums">
                    {member.inProgress}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Completed</span>
                  <span className="font-semibold text-success tabular-nums">{member.completed}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {onViewAll ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent-banner px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-lavender-strong">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-ink-primary">
                {members.length} active contributors tracked
              </p>
              <p className="text-[11px] text-ink-muted">Manage assignments & user roles</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink-primary hover:text-lavender-strong"
          >
            Open directory
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </Card>
  );
}
