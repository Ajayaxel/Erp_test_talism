import { useCallback, useEffect, useState } from 'react';
import { Download, Search } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  Pagination,
  Select,
  StatStrip,
} from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { attendanceService } from '../../../services/attendanceService';
import { userService } from '../../../services/userService';
import {
  formatMinutesToHours,
  formatTime,
  getCurrentMonthKey,
  getTodayDateKey,
  LEAVE_TYPE_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';
import { LeaveReviewModal } from '../components/LeaveModals';

const TABS = [
  { id: 'daily', label: 'Daily Attendance' },
  { id: 'monthly', label: 'Monthly Attendance' },
  { id: 'late', label: 'Late Arrivals' },
  { id: 'leaves', label: 'Leave Approvals' },
  { id: 'reports', label: 'Attendance Reports' },
];

export function AdminAttendancePage() {
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('daily');
  const [employees, setEmployees] = useState([]);

  // Daily state
  const [dailyDate, setDailyDate] = useState(getTodayDateKey);
  const [dailyStatus, setDailyStatus] = useState('');
  const [dailySearch, setDailySearch] = useState('');
  const debouncedDailySearch = useDebounce(dailySearch, 250);
  const [dailyPage, setDailyPage] = useState(1);
  const [dailyData, setDailyData] = useState({ summary: {}, items: [], pagination: null });
  const [dailyLoading, setDailyLoading] = useState(true);

  // Monthly / Late / Reports shared filters
  const [month, setMonth] = useState(getCurrentMonthKey);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [monthlyData, setMonthlyData] = useState({ items: [], pagination: null });
  const [monthlyLoading, setMonthlyLoading] = useState(false);

  const [latePage, setLatePage] = useState(1);
  const [lateData, setLateData] = useState({ items: [], pagination: null });
  const [lateLoading, setLateLoading] = useState(false);

  // Leaves state
  const [leaveStatus, setLeaveStatus] = useState('pending');
  const [leavePage, setLeavePage] = useState(1);
  const [leavesData, setLeavesData] = useState({ items: [], pagination: null });
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewing, setReviewing] = useState(false);

  // Reports state
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');
  const [reportData, setReportData] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  useEffect(() => {
    userService
      .list({ limit: 100, status: 'active', role: 'user' })
      .then((res) => setEmployees(res.data?.items || []))
      .catch(() => {});
  }, []);

  const fetchDaily = useCallback(async () => {
    setDailyLoading(true);
    try {
      const res = await attendanceService.getDaily({
        date: dailyDate,
        page: dailyPage,
        limit: 15,
        ...(dailyStatus ? { status: dailyStatus } : {}),
        ...(debouncedDailySearch.trim() ? { search: debouncedDailySearch.trim() } : {}),
      });
      setDailyData(res.data || { summary: {}, items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDailyLoading(false);
    }
  }, [dailyDate, dailyPage, dailyStatus, debouncedDailySearch, toast]);

  const fetchMonthly = useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const res = await attendanceService.getMonthlyOverview({
        month,
        page: monthlyPage,
        limit: 15,
        ...(selectedUserId ? { userId: selectedUserId } : {}),
      });
      setMonthlyData(res.data || { items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMonthlyLoading(false);
    }
  }, [month, monthlyPage, selectedUserId, toast]);

  const fetchLate = useCallback(async () => {
    setLateLoading(true);
    try {
      const res = await attendanceService.getLateArrivals({
        month,
        page: latePage,
        limit: 15,
        ...(selectedUserId ? { userId: selectedUserId } : {}),
      });
      setLateData(res.data || { items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLateLoading(false);
    }
  }, [latePage, month, selectedUserId, toast]);

  const fetchLeaves = useCallback(async () => {
    setLeavesLoading(true);
    try {
      const res = await attendanceService.getAllLeaves({
        page: leavePage,
        limit: 15,
        ...(leaveStatus ? { status: leaveStatus } : {}),
      });
      setLeavesData(res.data || { items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLeavesLoading(false);
    }
  }, [leavePage, leaveStatus, toast]);

  const fetchReports = useCallback(async () => {
    setReportLoading(true);
    try {
      const params =
        reportStart && reportEnd
          ? { startDate: reportStart, endDate: reportEnd }
          : { month };
      if (selectedUserId) params.userId = selectedUserId;
      const res = await attendanceService.getReports(params);
      setReportData(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReportLoading(false);
    }
  }, [month, reportEnd, reportStart, selectedUserId, toast]);

  useEffect(() => {
    fetchDaily();
  }, [fetchDaily]);

  useEffect(() => {
    if (activeTab === 'monthly') fetchMonthly();
    if (activeTab === 'late') fetchLate();
    if (activeTab === 'leaves') fetchLeaves();
    if (activeTab === 'reports') fetchReports();
  }, [activeTab, fetchLate, fetchLeaves, fetchMonthly, fetchReports]);

  const handleReviewLeave = async (leaveId, payload) => {
    setReviewing(true);
    try {
      const res = await attendanceService.reviewLeave(leaveId, payload);
      toast.success(res.message || `Leave request ${payload.status}`);
      setReviewTarget(null);
      await Promise.all([fetchLeaves(), fetchDaily()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReviewing(false);
    }
  };

  const handleExportCsv = () => {
    const rows = reportData?.rows || [];
    if (rows.length === 0) {
      toast.info('No report rows to export');
      return;
    }

    const headers = [
      'Employee',
      'Email',
      'Department',
      'Present Days',
      'Late Days',
      'Half Days',
      'Leave Days',
      'Total Work Hours',
      'Total Late Minutes',
    ];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) =>
        [
          `"${r.user.name}"`,
          `"${r.user.email}"`,
          `"${r.user.department || ''}"`,
          r.presentDays,
          r.lateDays,
          r.halfDays,
          r.leaveDays,
          r.totalWorkHours,
          r.totalLateMinutes,
        ].join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-report-${reportData?.range?.label || month}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Attendance report exported');
  };

  const summary = dailyData.summary || {};
  const statItems = [
    { label: 'Total staff', value: summary.totalStaff ?? 0, subtext: dailyDate },
    { label: 'Present', value: summary.present ?? 0, subtext: 'On time' },
    { label: 'Late arrivals', value: summary.late ?? 0, subtext: 'After grace' },
    { label: 'Half day', value: summary.halfDay ?? 0, subtext: 'Short shift' },
    { label: 'On leave', value: summary.onLeave ?? 0, subtext: 'Approved' },
    { label: 'Absent', value: summary.absent ?? 0, subtext: 'Not checked in' },
  ];

  const renderEmployeeCell = (emp) => (
    <div className="flex items-center gap-2.5">
      <Avatar user={emp} size="md" />
      <div>
        <p className="text-xs font-semibold text-ink-primary">{emp?.name}</p>
        <p className="text-[11px] text-ink-muted">{emp?.department || emp?.email}</p>
      </div>
    </div>
  );

  const dailyColumns = [
    { key: 'user', label: 'Employee', render: (row) => renderEmployeeCell(row.user) },
    {
      key: 'checkIn',
      label: 'Check-in',
      render: (row) => <span className="text-xs text-ink-secondary">{formatTime(row.checkIn)}</span>,
    },
    {
      key: 'checkOut',
      label: 'Check-out',
      render: (row) => <span className="text-xs text-ink-secondary">{formatTime(row.checkOut)}</span>,
    },
    {
      key: 'workMinutes',
      label: 'Work hours',
      render: (row) => (
        <span className="text-xs font-medium text-ink-primary">
          {formatMinutesToHours(row.workMinutes)}
        </span>
      ),
    },
    {
      key: 'lateMinutes',
      label: 'Late arrival',
      render: (row) =>
        row.isLate ? (
          <Badge tone="warning" label={`+${row.lateMinutes}m`} />
        ) : (
          <span className="text-xs text-ink-muted">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge value={row.status} label={STATUS_LABELS[row.status] || row.status} />
      ),
    },
  ];

  const monthlyColumns = [
    { key: 'user', label: 'Employee', render: (row) => renderEmployeeCell(row.user) },
    { key: 'presentDays', label: 'Present' },
    {
      key: 'lateDays',
      label: 'Late',
      render: (row) =>
        row.lateDays > 0 ? <Badge tone="warning" label={row.lateDays} /> : row.lateDays,
    },
    { key: 'halfDays', label: 'Half Day' },
    { key: 'leaveDays', label: 'On Leave' },
    {
      key: 'totalWorkHours',
      label: 'Work Hours',
      render: (row) => <span className="font-semibold text-ink-primary">{row.totalWorkHours}h</span>,
    },
    {
      key: 'totalLateMinutes',
      label: 'Late Mins',
      render: (row) => <span className="text-xs text-ink-secondary">{row.totalLateMinutes}m</span>,
    },
  ];

  const lateColumns = [
    { key: 'user', label: 'Employee', render: (row) => renderEmployeeCell(row.user) },
    { key: 'date', label: 'Date' },
    {
      key: 'checkIn',
      label: 'Check-in time',
      render: (row) => <span className="text-xs text-ink-secondary">{formatTime(row.checkIn)}</span>,
    },
    {
      key: 'lateMinutes',
      label: 'Late by',
      render: (row) => <Badge tone="warning" label={`${row.lateMinutes} mins`} />,
    },
    {
      key: 'notes',
      label: 'Notes',
      render: (row) => <span className="text-xs text-ink-muted">{row.notes || '—'}</span>,
    },
  ];

  const leaveColumns = [
    { key: 'user', label: 'Employee', render: (row) => renderEmployeeCell(row.user) },
    {
      key: 'leaveType',
      label: 'Type',
      render: (row) => (
        <span className="text-xs font-medium text-ink-primary">
          {LEAVE_TYPE_LABELS[row.leaveType] || row.leaveType}
        </span>
      ),
    },
    {
      key: 'dates',
      label: 'Dates',
      render: (row) => (
        <span className="text-xs text-ink-secondary">
          {row.startDate} → {row.endDate} ({row.totalDays}d)
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (row) => <p className="max-w-xs truncate text-xs text-ink-secondary">{row.reason}</p>,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge value={row.status} label={STATUS_LABELS[row.status] || row.status} />
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) =>
        row.status === 'pending' ? (
          <Button size="sm" onClick={() => setReviewTarget(row)}>
            Review
          </Button>
        ) : (
          <div className="inline-flex items-center justify-end gap-1.5 text-xs text-ink-muted">
            {row.reviewedBy ? <Avatar user={row.reviewedBy} size="xs" /> : null}
            <span>{row.reviewedBy?.name ? `By ${row.reviewedBy.name}` : 'Reviewed'}</span>
          </div>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          Attendance management
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Monitor daily check-ins, late arrivals, monthly summaries, leave approvals, and exportable reports.
        </p>
      </div>

      <StatStrip items={statItems} />

      {/* Section tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-subtle bg-surface p-1.5">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          const pendingBadge = tab.id === 'leaves' && (summary.pendingLeaves ?? 0) > 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                isActive
                  ? 'bg-brand text-surface shadow-xs'
                  : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
              }`}
            >
              <span>{tab.label}</span>
              {pendingBadge ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                    isActive ? 'bg-surface/20 text-surface' : 'bg-warning-bg text-warning'
                  }`}
                >
                  {summary.pendingLeaves}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Daily Attendance */}
      {activeTab === 'daily' ? (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                placeholder="Search employee by name, email, or department..."
                value={dailySearch}
                onChange={(e) => {
                  setDailySearch(e.target.value);
                  setDailyPage(1);
                }}
                className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            <input
              type="date"
              value={dailyDate}
              onChange={(e) => {
                setDailyDate(e.target.value);
                setDailyPage(1);
              }}
              className="h-10 w-full rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
            />

            <Select
              value={dailyStatus}
              onChange={(e) => {
                setDailyStatus(e.target.value);
                setDailyPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="present">Present</option>
              <option value="late">Late</option>
              <option value="half_day">Half Day</option>
              <option value="on_leave">On Leave</option>
              <option value="absent">Absent</option>
            </Select>
          </div>

          <DataTable
            columns={dailyColumns}
            rows={dailyData.items}
            loading={dailyLoading}
            rowKey={(row) => row._id}
            emptyTitle="No employees match filters"
          />
          <Pagination pagination={dailyData.pagination} onPageChange={setDailyPage} />
        </div>
      ) : null}

      {/* Tab 2: Monthly Attendance */}
      {activeTab === 'monthly' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-subtle bg-surface p-4">
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setMonthlyPage(1);
              }}
              className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
            />
            <div className="w-full sm:w-56">
              <Select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setMonthlyPage(1);
                }}
              >
                <option value="">All employees</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <DataTable
            columns={monthlyColumns}
            rows={monthlyData.items}
            loading={monthlyLoading}
            rowKey={(row) => row.user?._id}
            emptyTitle="No monthly records"
          />
          <Pagination pagination={monthlyData.pagination} onPageChange={setMonthlyPage} />
        </div>
      ) : null}

      {/* Tab 3: Late Arrivals */}
      {activeTab === 'late' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-subtle bg-surface p-4">
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setLatePage(1);
              }}
              className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
            />
            <div className="w-full sm:w-56">
              <Select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  setLatePage(1);
                }}
              >
                <option value="">All employees</option>
                {employees.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <DataTable
            columns={lateColumns}
            rows={lateData.items}
            loading={lateLoading}
            emptyTitle="No late arrivals"
            emptyDescription="Great punctuality! No late check-ins recorded for this period."
          />
          <Pagination pagination={lateData.pagination} onPageChange={setLatePage} />
        </div>
      ) : null}

      {/* Tab 4: Leave Approvals */}
      {activeTab === 'leaves' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-subtle bg-surface p-4">
            <span className="text-xs font-medium text-ink-secondary">
              Filter leave requests by approval status
            </span>
            <div className="w-full sm:w-52">
              <Select
                value={leaveStatus}
                onChange={(e) => {
                  setLeaveStatus(e.target.value);
                  setLeavePage(1);
                }}
              >
                <option value="pending">Pending approval</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="">All requests</option>
              </Select>
            </div>
          </div>

          <DataTable
            columns={leaveColumns}
            rows={leavesData.items}
            loading={leavesLoading}
            emptyTitle="No leave requests"
            emptyDescription="No matching leave requests found."
          />
          <Pagination pagination={leavesData.pagination} onPageChange={setLeavePage} />
        </div>
      ) : null}

      {/* Tab 5: Attendance Reports */}
      {activeTab === 'reports' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-subtle bg-surface p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="month"
                value={month}
                onChange={(e) => {
                  setMonth(e.target.value);
                  setReportStart('');
                  setReportEnd('');
                }}
                className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
              />
              <input
                type="date"
                value={reportStart}
                onChange={(e) => setReportStart(e.target.value)}
                title="Custom start date"
                className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
              />
              <input
                type="date"
                value={reportEnd}
                onChange={(e) => setReportEnd(e.target.value)}
                title="Custom end date"
                className="h-10 rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
              />
              <div className="w-full sm:w-48">
                <Select
                  value={selectedUserId}
                  onChange={(e) => setSelectedUserId(e.target.value)}
                >
                  <option value="">All employees</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <Button onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Export CSV
            </Button>
          </div>

          <DataTable
            columns={monthlyColumns}
            rows={reportData?.rows || []}
            loading={reportLoading}
            rowKey={(row) => row.user?._id}
            emptyTitle="No report data"
          />
        </div>
      ) : null}

      <LeaveReviewModal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        leave={reviewTarget}
        onReview={handleReviewLeave}
        submitting={reviewing}
      />
    </div>
  );
}
