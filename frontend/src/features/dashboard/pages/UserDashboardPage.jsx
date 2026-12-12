import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { Badge, Button, Card, Skeleton, StatStrip } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { attendanceService } from '../../../services/attendanceService';
import { dashboardService } from '../../../services/dashboardService';
import { formatDate, PRIORITY_LABELS, STATUS_LABELS } from '../../../utils/formatters';
import { AttendanceCheckCard } from '../../attendance/components/AttendanceCheckCard';
import { CompletionMeterCard, PriorityDistributionCard } from '../components/DashboardWidgets';

export function UserDashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [attendanceActionLoading, setAttendanceActionLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, todayRes] = await Promise.all([
        dashboardService.getUserOverview(),
        attendanceService.getMyToday(),
      ]);
      setData(dashRes.data);
      setTodayAttendance(todayRes.data);
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCheckIn = async (notes) => {
    setAttendanceActionLoading(true);
    try {
      const res = await attendanceService.checkIn(notes);
      toast.success(res.message || 'Checked in successfully');
      const todayRes = await attendanceService.getMyToday();
      setTodayAttendance(todayRes.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAttendanceActionLoading(false);
    }
  };

  const handleCheckOut = async (notes) => {
    setAttendanceActionLoading(true);
    try {
      const res = await attendanceService.checkOut(notes);
      toast.success(res.message || 'Checked out successfully');
      const todayRes = await attendanceService.getMyToday();
      setTodayAttendance(todayRes.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAttendanceActionLoading(false);
    }
  };

  const summary = data?.summary || {};
  const statItems = [
    { label: 'Assigned tasks', value: summary.totalAssignedTasks ?? 0, subtext: 'Your queue' },
    { label: 'Pending', value: summary.pendingTasks ?? 0, subtext: 'Awaiting start' },
    { label: 'In progress', value: summary.inProgressTasks ?? 0, subtext: 'Currently active' },
    { label: 'Completed', value: summary.completedTasks ?? 0, subtext: 'Finished' },
    { label: 'Cancelled', value: summary.cancelledTasks ?? 0, subtext: 'Closed' },
    {
      label: 'Completion rate',
      value: `${summary.completionRate ?? 0}%`,
      subtext: 'Overall progress',
      highlight: 'Live',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          My operations dashboard
        </h1>
        <Button variant="secondary" size="sm" onClick={loadDashboard} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-danger/20 bg-danger-bg px-4 py-3 text-sm text-danger">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-6">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : (
        <>
          <AttendanceCheckCard
            todayState={todayAttendance}
            onCheckIn={handleCheckIn}
            onCheckOut={handleCheckOut}
            loading={attendanceActionLoading}
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate('/attendance')}>
                Attendance & leaves
              </Button>
            }
          />

          <StatStrip items={statItems} />

          <div className="grid gap-6 lg:grid-cols-2">
            <PriorityDistributionCard
              items={data?.priorityBreakdown || []}
              total={summary.totalAssignedTasks ?? 0}
            />
            <CompletionMeterCard
              title="My completion rate"
              completionRate={summary.completionRate ?? 0}
              completed={summary.completedTasks ?? 0}
              total={summary.totalAssignedTasks ?? 0}
            />
          </div>

          <Card
            title="Upcoming deadlines"
            action={
              <Button variant="secondary" size="sm" onClick={() => navigate('/my-tasks')}>
                Go to my tasks
              </Button>
            }
          >
            {(data?.upcomingDeadlines || []).length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No upcoming active deadlines right now.
              </p>
            ) : (
              <div className="divide-y divide-subtle">
                {data.upcomingDeadlines.map((task) => (
                  <div
                    key={task._id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">{task.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Due: {formatDate(task.dueDate)}
                      </p>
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
