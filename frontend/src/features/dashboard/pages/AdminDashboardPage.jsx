import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Avatar, Badge, Button, Card, Skeleton, StatStrip } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { dashboardService } from '../../../services/dashboardService';
import { formatDate, PRIORITY_LABELS, STATUS_LABELS } from '../../../utils/formatters';
import {
  CompletionMeterCard,
  PriorityDistributionCard,
  TeamPerformanceCard,
  WeeklyActivityChart,
} from '../components/DashboardWidgets';

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardService.getAdminOverview();
      setData(res.data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = data?.summary || {};
  const statItems = [
    { label: 'Total users', value: summary.totalUsers ?? 0, subtext: 'Directory accounts' },
    { label: 'Active users', value: summary.activeUsers ?? 0, subtext: 'Enabled access' },
    { label: 'Total tasks', value: summary.totalTasks ?? 0, subtext: 'All operations' },
    { label: 'Pending tasks', value: summary.pendingTasks ?? 0, subtext: 'Assigned queue' },
    { label: 'In-progress', value: summary.inProgressTasks ?? 0, subtext: 'Active work' },
    {
      label: 'Completed',
      value: summary.completedTasks ?? 0,
      subtext: 'Rate',
      highlight: `${summary.completionRate ?? 0}%`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          Operations dashboard
        </h1>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadDashboard} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <div className="rounded-2xl border border-danger/20 bg-danger-bg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        </div>
      ) : (
        <>
          <StatStrip items={statItems} />

          <div className="grid gap-6 lg:grid-cols-2">
            <WeeklyActivityChart series={data?.weeklyActivity || []} />
            <TeamPerformanceCard
              members={data?.teamPerformance || []}
              onViewAll={() => navigate('/users')}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <PriorityDistributionCard
              items={data?.priorityBreakdown || []}
              total={summary.totalTasks ?? 0}
            />
            <CompletionMeterCard
              completionRate={summary.completionRate ?? 0}
              completed={summary.completedTasks ?? 0}
              total={summary.totalTasks ?? 0}
            />
          </div>

          <Card
            title="Recent task activities"
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate('/tasks')}>
                View all tasks
              </Button>
            }
          >
            {(data?.recentActivities || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No task activity recorded yet. Create a task to get started.
              </p>
            ) : (
              <div className="divide-y divide-subtle">
                {data.recentActivities.map((task) => (
                  <div
                    key={task._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">{task.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                        {(task.assignedTo || []).length > 0 ? (
                          <div className="flex -space-x-1.5">
                            {task.assignedTo.slice(0, 3).map((u) => (
                              <Avatar
                                key={u._id}
                                user={u}
                                size="sm"
                                className="ring-2 ring-surface"
                              />
                            ))}
                          </div>
                        ) : null}
                        <span>
                          Assigned to{' '}
                          {(task.assignedTo || []).map((u) => u.name).join(', ') || 'Unassigned'} •
                          Updated {formatDate(task.updatedAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        value={task.priority}
                        label={PRIORITY_LABELS[task.priority] || task.priority}
                      />
                      <Badge
                        value={task.status}
                        label={STATUS_LABELS[task.status] || task.status}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
