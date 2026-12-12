import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Badge, Button, Card, Skeleton } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { taskService } from '../../../services/taskService';
import {
  formatDate,
  getTodayDateKey,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';
import { TaskDetailModal } from '../../tasks/components/TaskModals';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const toDateKey = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
};

const isTaskOnDate = (task, targetKey) => {
  const startKey = task.startDate ? toDateKey(task.startDate) : '';
  const dueKey = task.dueDate ? toDateKey(task.dueDate) : '';

  if (startKey && dueKey) {
    return targetKey >= startKey && targetKey <= dueKey;
  }
  return dueKey === targetKey || startKey === targetKey;
};

export function MyCalendarPage() {
  const toast = useToast();

  const [view, setView] = useState('monthly');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(getTodayDateKey);
  const [calendarData, setCalendarData] = useState({
    tasks: [],
    upcomingDeadlines: [],
    overdueTasks: [],
  });
  const [loading, setLoading] = useState(true);

  const [selectedTask, setSelectedTask] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const cursorMonthKey = `${cursorDate.getFullYear()}-${String(
    cursorDate.getMonth() + 1
  ).padStart(2, '0')}`;

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await taskService.getCalendar({ month: cursorMonthKey });
      setCalendarData(
        res.data || { tasks: [], upcomingDeadlines: [], overdueTasks: [] }
      );
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [cursorMonthKey, toast]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  const handleStatusChange = async (taskId, status) => {
    setUpdatingStatus(true);
    try {
      const res = await taskService.updateStatus(taskId, status);
      if (selectedTask?._id === taskId) setSelectedTask(res.data);
      toast.success(`Task marked as ${STATUS_LABELS[status] || status}`);
      await fetchCalendar();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddComment = async (taskId, text) => {
    try {
      const res = await taskService.addComment(taskId, text);
      setSelectedTask(res.data);
      toast.success('Progress update posted');
      await fetchCalendar();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const monthGridDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstDayOfMonth = new Date(year, month, 1);
    const startOffset = firstDayOfMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i += 1) {
      const d = new Date(year, month, 1 - (startOffset - i));
      cells.push({ date: d, key: toDateKey(d), inCurrentMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({ date: d, key: toDateKey(d), inCurrentMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      const d = new Date(last);
      d.setDate(d.getDate() + 1);
      cells.push({ date: d, key: toDateKey(d), inCurrentMonth: false });
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const [y, m, d] = selectedDateKey.split('-').map(Number);
    const base = new Date(y, m - 1, d);
    const dayOfWeek = base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() - dayOfWeek);

    return Array.from({ length: 7 }).map((_, idx) => {
      const day = new Date(start);
      day.setDate(start.getDate() + idx);
      return { date: day, key: toDateKey(day) };
    });
  }, [selectedDateKey]);

  const shiftPeriod = (direction) => {
    if (view === 'monthly') {
      const next = new Date(cursorDate.getFullYear(), cursorDate.getMonth() + direction, 1);
      setCursorDate(next);
      setSelectedDateKey(toDateKey(next));
    } else if (view === 'weekly') {
      const [y, m, d] = selectedDateKey.split('-').map(Number);
      const next = new Date(y, m - 1, d + direction * 7);
      setCursorDate(next);
      setSelectedDateKey(toDateKey(next));
    } else {
      const [y, m, d] = selectedDateKey.split('-').map(Number);
      const next = new Date(y, m - 1, d + direction);
      setCursorDate(next);
      setSelectedDateKey(toDateKey(next));
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    setCursorDate(now);
    setSelectedDateKey(toDateKey(now));
  };

  const todayKey = getTodayDateKey();
  const dailyTasks = useMemo(
    () => (calendarData.tasks || []).filter((t) => isTaskOnDate(t, selectedDateKey)),
    [calendarData.tasks, selectedDateKey]
  );

  const periodHeading =
    view === 'monthly'
      ? cursorDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : view === 'weekly'
      ? `${formatDate(weekDays[0].date)} – ${formatDate(weekDays[6].date)}`
      : formatDate(new Date(`${selectedDateKey}T00:00:00`));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            My calendar
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Daily agenda, weekly schedule, monthly view, upcoming deadlines, and overdue reminders.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-subtle bg-surface p-1">
          {[
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                view === tab.id
                  ? 'bg-brand text-surface'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-4">
        {/* Main Calendar Area */}
        <div className="space-y-4 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-subtle bg-surface px-4 py-3">
            <h2 className="text-sm font-semibold text-ink-primary sm:text-base">
              {periodHeading}
            </h2>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => shiftPeriod(-1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="secondary" size="sm" onClick={jumpToToday}>
                Today
              </Button>
              <Button variant="secondary" size="sm" onClick={() => shiftPeriod(1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {loading ? (
            <Skeleton className="h-96 w-full" />
          ) : view === 'monthly' ? (
            <div className="overflow-hidden rounded-2xl border border-subtle bg-surface">
              <div className="grid grid-cols-7 border-b border-subtle bg-surface-muted/50 text-center text-xs font-semibold text-ink-secondary">
                {WEEKDAYS.map((day) => (
                  <div key={day} className="py-2.5">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-subtle">
                {monthGridDays.map((cell) => {
                  const dayTasks = (calendarData.tasks || []).filter((t) =>
                    isTaskOnDate(t, cell.key)
                  );
                  const isToday = cell.key === todayKey;
                  const isSelected = cell.key === selectedDateKey;

                  return (
                    <div
                      key={cell.key}
                      onClick={() => setSelectedDateKey(cell.key)}
                      className={`min-h-24 cursor-pointer p-2 transition sm:min-h-28 ${
                        !cell.inCurrentMonth ? 'bg-surface-muted/30 text-ink-muted' : 'bg-surface'
                      } ${isSelected ? 'ring-2 ring-inset ring-brand' : 'hover:bg-surface-muted/40'}`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                            isToday ? 'bg-brand text-surface' : 'text-ink-primary'
                          }`}
                        >
                          {cell.date.getDate()}
                        </span>
                        {dayTasks.length > 0 ? (
                          <span className="text-[10px] font-medium text-ink-muted">
                            {dayTasks.length}
                          </span>
                        ) : null}
                      </div>

                      <div className="space-y-1">
                        {dayTasks.slice(0, 2).map((t) => (
                          <button
                            key={t._id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTask(t);
                            }}
                            className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-medium transition ${
                              t.status === 'completed'
                                ? 'bg-success-bg text-success'
                                : 'bg-brand-soft text-brand hover:opacity-85'
                            }`}
                          >
                            {t.title}
                          </button>
                        ))}
                        {dayTasks.length > 2 ? (
                          <p className="text-[10px] font-medium text-ink-muted">
                            +{dayTasks.length - 2} more
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : view === 'weekly' ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
              {weekDays.map((day) => {
                const dayTasks = (calendarData.tasks || []).filter((t) =>
                  isTaskOnDate(t, day.key)
                );
                const isToday = day.key === todayKey;

                return (
                  <div
                    key={day.key}
                    className={`flex min-h-60 flex-col rounded-2xl border bg-surface p-3 ${
                      isToday ? 'border-brand ring-1 ring-brand/30' : 'border-subtle'
                    }`}
                  >
                    <div className="mb-3 border-b border-subtle pb-2">
                      <p className="text-[11px] font-medium text-ink-muted">
                        {day.date.toLocaleDateString('en-US', { weekday: 'short' })}
                      </p>
                      <p className="text-sm font-bold text-ink-primary">{day.date.getDate()}</p>
                    </div>

                    <div className="space-y-2">
                      {dayTasks.length === 0 ? (
                        <p className="text-[11px] text-ink-muted">No tasks</p>
                      ) : (
                        dayTasks.map((t) => (
                          <button
                            key={t._id}
                            type="button"
                            onClick={() => setSelectedTask(t)}
                            className="w-full rounded-xl border border-subtle bg-surface-muted/40 p-2 text-left transition hover:border-brand"
                          >
                            <p className="truncate text-xs font-semibold text-ink-primary">
                              {t.title}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-1">
                              <Badge
                                value={t.priority}
                                label={PRIORITY_LABELS[t.priority] || t.priority}
                              />
                              <span className="text-[10px] font-semibold text-brand">
                                {t.progress ?? 0}%
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <Card title={`Tasks for ${formatDate(new Date(`${selectedDateKey}T00:00:00`))}`}>
              {dailyTasks.length === 0 ? (
                <p className="py-8 text-center text-xs text-ink-muted">
                  No tasks scheduled or due on this date.
                </p>
              ) : (
                <div className="divide-y divide-subtle">
                  {dailyTasks.map((task) => (
                    <div
                      key={task._id}
                      onClick={() => setSelectedTask(task)}
                      className="flex cursor-pointer flex-wrap items-center justify-between gap-3 py-3 transition hover:bg-surface-muted/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-primary">
                          {task.title}
                        </p>
                        <p className="text-xs text-ink-muted">
                          {formatDate(task.startDate)} → {formatDate(task.dueDate)} • Progress:{' '}
                          {task.progress ?? 0}%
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
          )}
        </div>

        {/* Right Side: Overdue Reminders & Upcoming Deadlines */}
        <div className="space-y-6">
          <Card
            title="Overdue reminders"
            action={
              <Badge
                tone={(calendarData.overdueTasks || []).length > 0 ? 'danger' : 'neutral'}
                label={(calendarData.overdueTasks || []).length}
              />
            }
          >
            {(calendarData.overdueTasks || []).length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">No overdue tasks.</p>
            ) : (
              <div className="space-y-2.5">
                {calendarData.overdueTasks.map((task) => (
                  <button
                    key={task._id}
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    className="flex w-full items-start gap-2.5 rounded-xl border border-danger/20 bg-danger-bg/40 p-3 text-left transition hover:border-danger"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink-primary">{task.title}</p>
                      <p className="mt-0.5 text-[11px] text-danger">
                        Due {formatDate(task.dueDate)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card title="Upcoming deadlines">
            {(calendarData.upcomingDeadlines || []).length === 0 ? (
              <p className="py-4 text-center text-xs text-ink-muted">
                No deadlines in the next 7 days.
              </p>
            ) : (
              <div className="space-y-2.5">
                {calendarData.upcomingDeadlines.map((task) => (
                  <button
                    key={task._id}
                    type="button"
                    onClick={() => setSelectedTask(task)}
                    className="flex w-full items-start gap-2.5 rounded-xl border border-subtle bg-surface-muted/40 p-3 text-left transition hover:border-brand"
                  >
                    <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink-primary">{task.title}</p>
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                        <span>{formatDate(task.dueDate)}</span>
                        <span className="font-semibold text-brand">{task.progress ?? 0}%</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      <TaskDetailModal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onStatusChange={handleStatusChange}
        onAddComment={handleAddComment}
        onTaskUpdated={(updated) => {
          setSelectedTask(updated);
          fetchCalendar();
        }}
        updatingStatus={updatingStatus}
      />
    </div>
  );
}
