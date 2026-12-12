import { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, Printer } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DataTable,
  Select,
  Skeleton,
  StatStrip,
} from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { jobService } from '../../../services/jobService';
import { reportService } from '../../../services/reportService';
import {
  formatDate,
  PRIORITY_LABELS,
  resolveAssetUrl,
  STATUS_LABELS,
} from '../../../utils/formatters';

const REPORT_TABS = [
  { id: 'employees', label: 'Employee Performance' },
  { id: 'departments', label: 'Department Reports' },
  { id: 'completed', label: 'Task Completion' },
  { id: 'pending', label: 'Pending Tasks' },
  { id: 'overdue', label: 'Overdue Tasks' },
  { id: 'monthly', label: 'Monthly Productivity' },
];

export function ReportsPage() {
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('employees');
  const [filters, setFilters] = useState({ startDate: '', endDate: '', department: '' });
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exportingFormat, setExportingFormat] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getOverview({
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
        ...(filters.endDate ? { endDate: filters.endDate } : {}),
        ...(filters.department ? { department: filters.department } : {}),
      });
      setReport(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, toast]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleBackgroundExport = async (format) => {
    setExportingFormat(format);
    try {
      const queuedRes = await reportService.exportReport({
        format,
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
        ...(filters.endDate ? { endDate: filters.endDate } : {}),
        ...(filters.department ? { department: filters.department } : {}),
      });

      const payload = queuedRes.data;
      if (payload?.queued && payload?.jobId) {
        toast.success(`${format.toUpperCase()} export queued in background...`);
        const result = await jobService.waitForCompletion(payload.queue, payload.jobId);
        if (result?.fileUrl) {
          const link = document.createElement('a');
          link.href = resolveAssetUrl(result.fileUrl);
          link.download = result.filename || `erp-report.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
          link.target = '_blank';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          toast.success(`${format.toUpperCase()} report downloaded`);
        }
      } else {
        toast.success(queuedRes.message || `${format.toUpperCase()} report queued`);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setExportingFormat('');
    }
  };

  const summary = report?.summary || {};
  const statItems = [
    { label: 'Total tasks', value: summary.totalTasks ?? 0, subtext: 'Filtered scope' },
    { label: 'Completed', value: summary.completedTasks ?? 0, subtext: 'Finished' },
    { label: 'Pending', value: summary.pendingTasks ?? 0, subtext: 'Open work' },
    { label: 'Overdue', value: summary.overdueTasks ?? 0, subtext: 'Past due date' },
    {
      label: 'Completion rate',
      value: `${summary.completionRate ?? 0}%`,
      subtext: 'Efficiency',
      highlight: 'Live',
    },
    { label: 'Active staff', value: summary.activeEmployees ?? 0, subtext: 'Contributors' },
  ];

  const employeeColumns = [
    {
      key: 'user',
      label: 'Employee',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar user={row.user} size="md" />
          <div>
            <p className="text-xs font-semibold text-ink-primary">{row.user?.name}</p>
            <p className="text-[11px] text-ink-muted">{row.user?.department || 'Operations'}</p>
          </div>
        </div>
      ),
    },
    { key: 'totalAssigned', label: 'Assigned' },
    {
      key: 'completed',
      label: 'Completed',
      render: (row) => <span className="font-semibold text-success">{row.completed}</span>,
    },
    { key: 'inProgress', label: 'In Progress' },
    { key: 'pending', label: 'Pending' },
    {
      key: 'overdue',
      label: 'Overdue',
      render: (row) =>
        row.overdue > 0 ? <Badge tone="danger" label={row.overdue} /> : row.overdue,
    },
    {
      key: 'completionRate',
      label: 'Rate',
      render: (row) => <Badge tone="lavender" label={`${row.completionRate}%`} />,
    },
  ];

  const departmentColumns = [
    {
      key: 'department',
      label: 'Department',
      render: (row) => <span className="font-semibold text-ink-primary">{row.department}</span>,
    },
    { key: 'staffCount', label: 'Staff' },
    { key: 'totalTasks', label: 'Total Tasks' },
    {
      key: 'completedTasks',
      label: 'Completed',
      render: (row) => <span className="font-semibold text-success">{row.completedTasks}</span>,
    },
    { key: 'pendingTasks', label: 'Pending' },
    {
      key: 'overdueTasks',
      label: 'Overdue',
      render: (row) =>
        row.overdueTasks > 0 ? (
          <Badge tone="danger" label={row.overdueTasks} />
        ) : (
          row.overdueTasks
        ),
    },
    {
      key: 'completionRate',
      label: 'Rate',
      render: (row) => <Badge tone="lavender" label={`${row.completionRate}%`} />,
    },
  ];

  const taskColumns = [
    {
      key: 'title',
      label: 'Task',
      render: (row) => <span className="font-medium text-ink-primary">{row.title}</span>,
    },
    {
      key: 'assignedTo',
      label: 'Assignees',
      render: (row) => (
        <span className="text-xs text-ink-secondary">
          {(row.assignedTo || []).map((u) => u.name).join(', ') || 'Unassigned'}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (row) => (
        <Badge value={row.priority} label={PRIORITY_LABELS[row.priority] || row.priority} />
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge value={row.status} label={STATUS_LABELS[row.status] || row.status} />
      ),
    },
    {
      key: 'dueDate',
      label: activeTab === 'overdue' ? 'Overdue' : 'Due Date',
      render: (row) =>
        activeTab === 'overdue' ? (
          <Badge tone="danger" label={`${row.daysOverdue}d overdue (${formatDate(row.dueDate)})`} />
        ) : (
          <span className="text-xs text-ink-secondary">{formatDate(row.dueDate)}</span>
        ),
    },
  ];

  const monthlyMax = Math.max(
    ...(report?.monthlyProductivity || []).map((m) => Math.max(m.created, m.completed)),
    4
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Reports & analytics
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Employee performance, department metrics, overdue tracking, and monthly productivity.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleBackgroundExport('excel')}
            disabled={loading || Boolean(exportingFormat)}
          >
            <FileSpreadsheet className="h-4 w-4 text-success" />
            {exportingFormat === 'excel' ? 'Generating Excel...' : 'Export Excel (.xlsx)'}
          </Button>
          <Button
            size="sm"
            onClick={() => handleBackgroundExport('pdf')}
            disabled={loading || Boolean(exportingFormat)}
          >
            <Printer className="h-4 w-4" />
            {exportingFormat === 'pdf' ? 'Generating PDF...' : 'Export PDF'}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-3">
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
          title="Created from"
          className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
          title="Created to"
          className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
        />
        <Select
          value={filters.department}
          onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}
        >
          <option value="">All departments</option>
          {(report?.departments || []).map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <>
          <StatStrip items={statItems} />

          <div className="no-print flex flex-wrap gap-1.5 rounded-2xl border border-subtle bg-surface p-1.5">
            {REPORT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-brand text-surface shadow-xs'
                    : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'employees' ? (
            <DataTable
              columns={employeeColumns}
              rows={report?.employeePerformance || []}
              rowKey={(r) => r.user?._id}
              emptyTitle="No employee metrics available"
            />
          ) : null}

          {activeTab === 'departments' ? (
            <DataTable
              columns={departmentColumns}
              rows={report?.departmentReport || []}
              rowKey="department"
              emptyTitle="No department metrics available"
            />
          ) : null}

          {activeTab === 'completed' ? (
            <DataTable
              columns={taskColumns}
              rows={report?.completedTasks || []}
              emptyTitle="No completed tasks in this range"
            />
          ) : null}

          {activeTab === 'pending' ? (
            <DataTable
              columns={taskColumns}
              rows={report?.pendingTasks || []}
              emptyTitle="No pending tasks"
            />
          ) : null}

          {activeTab === 'overdue' ? (
            <DataTable
              columns={taskColumns}
              rows={report?.overdueTasks || []}
              emptyTitle="No overdue tasks"
              emptyDescription="All open tasks are within their scheduled due dates."
            />
          ) : null}

          {activeTab === 'monthly' ? (
            <Card title="Monthly productivity (last 6 months)">
              <div className="flex h-60 items-end justify-between gap-4 pt-4">
                {(report?.monthlyProductivity || []).map((m) => {
                  const createdPct = Math.max(
                    Math.round((m.created / monthlyMax) * 100),
                    m.created > 0 ? 15 : 8
                  );
                  const completedPct = Math.max(
                    Math.round((m.completed / monthlyMax) * 100),
                    m.completed > 0 ? 15 : 8
                  );
                  return (
                    <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex h-44 w-full items-end justify-center gap-1.5">
                        <div
                          className="chart-bar-track flex h-full w-6 items-end overflow-hidden rounded-xl"
                          title={`Created: ${m.created}`}
                        >
                          <div
                            className="w-full rounded-xl bg-lavender-track"
                            style={{ height: `${createdPct}%` }}
                          />
                        </div>
                        <div
                          className="chart-bar-track flex h-full w-6 items-end overflow-hidden rounded-xl"
                          title={`Completed: ${m.completed}`}
                        >
                          <div
                            className="w-full rounded-xl bg-brand"
                            style={{ height: `${completedPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-semibold text-ink-primary">{m.label}</p>
                        <p className="text-[11px] text-ink-muted">
                          {m.completed}/{m.created} ({m.completionRate}%)
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
