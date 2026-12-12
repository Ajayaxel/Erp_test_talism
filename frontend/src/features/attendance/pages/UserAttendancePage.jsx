import { useCallback, useEffect, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  Pagination,
  Select,
  StatStrip,
} from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { attendanceService } from '../../../services/attendanceService';
import {
  formatMinutesToHours,
  formatTime,
  getCurrentMonthKey,
  LEAVE_TYPE_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';
import { AttendanceCheckCard } from '../components/AttendanceCheckCard';
import { LeaveRequestModal } from '../components/LeaveModals';

export function UserAttendancePage() {
  const toast = useToast();

  const [todayState, setTodayState] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [activeTab, setActiveTab] = useState('monthly');
  const [month, setMonth] = useState(getCurrentMonthKey);
  const [monthlyStatus, setMonthlyStatus] = useState('');
  const [monthlyPage, setMonthlyPage] = useState(1);
  const [monthlyData, setMonthlyData] = useState({ summary: {}, items: [], pagination: null });
  const [monthlyLoading, setMonthlyLoading] = useState(true);

  const [leaveStatusFilter, setLeaveStatusFilter] = useState('');
  const [leavePage, setLeavePage] = useState(1);
  const [leavesData, setLeavesData] = useState({ items: [], pagination: null });
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [submittingLeave, setSubmittingLeave] = useState(false);

  const loadToday = useCallback(async () => {
    try {
      const res = await attendanceService.getMyToday();
      setTodayState(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  }, [toast]);

  const loadMonthly = useCallback(async () => {
    setMonthlyLoading(true);
    try {
      const res = await attendanceService.getMyMonthly({
        month,
        page: monthlyPage,
        limit: 15,
        ...(monthlyStatus ? { status: monthlyStatus } : {}),
      });
      setMonthlyData(res.data || { summary: {}, items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMonthlyLoading(false);
    }
  }, [month, monthlyPage, monthlyStatus, toast]);

  const loadLeaves = useCallback(async () => {
    setLeavesLoading(true);
    try {
      const res = await attendanceService.getMyLeaves({
        page: leavePage,
        limit: 10,
        ...(leaveStatusFilter ? { status: leaveStatusFilter } : {}),
      });
      setLeavesData(res.data || { items: [], pagination: null });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLeavesLoading(false);
    }
  }, [leavePage, leaveStatusFilter, toast]);

  useEffect(() => {
    loadToday();
  }, [loadToday]);

  useEffect(() => {
    loadMonthly();
  }, [loadMonthly]);

  useEffect(() => {
    if (activeTab === 'leaves') {
      loadLeaves();
    }
  }, [activeTab, loadLeaves]);

  const handleCheckIn = async (notes) => {
    setActionLoading(true);
    try {
      const res = await attendanceService.checkIn(notes);
      toast.success(res.message || 'Checked in successfully');
      await Promise.all([loadToday(), loadMonthly()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async (notes) => {
    setActionLoading(true);
    try {
      const res = await attendanceService.checkOut(notes);
      toast.success(res.message || 'Checked out successfully');
      await Promise.all([loadToday(), loadMonthly()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateLeave = async (payload) => {
    setSubmittingLeave(true);
    try {
      const res = await attendanceService.createLeave(payload);
      toast.success(res.message || 'Leave request submitted');
      setLeaveModalOpen(false);
      setActiveTab('leaves');
      setLeavePage(1);
      await Promise.all([loadMonthly(), loadLeaves()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleCancelLeave = async (leaveId) => {
    try {
      const res = await attendanceService.cancelMyLeave(leaveId);
      toast.success(res.message || 'Leave request cancelled');
      await Promise.all([loadMonthly(), loadLeaves()]);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const summary = monthlyData.summary || {};
  const statItems = [
    { label: 'Present days', value: summary.presentDays ?? 0, subtext: month },
    { label: 'Late arrivals', value: summary.lateArrivals ?? 0, subtext: 'This month' },
    { label: 'Half days', value: summary.halfDays ?? 0, subtext: 'Short shifts' },
    { label: 'Leave days', value: summary.leaveDays ?? 0, subtext: 'Approved' },
    { label: 'Work hours', value: `${summary.totalWorkHours ?? 0}h`, subtext: 'Total logged' },
    { label: 'Pending leaves', value: summary.pendingLeaves ?? 0, subtext: 'Awaiting review' },
  ];

  const attendanceColumns = [
    {
      key: 'date',
      label: 'Date',
      render: (row) => <span className="font-medium text-ink-primary">{row.date}</span>,
    },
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
          <Badge tone="warning" label={`Late ${row.lateMinutes}m`} />
        ) : (
          <span className="text-xs text-ink-muted">On time</span>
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

  const leaveColumns = [
    {
      key: 'leaveType',
      label: 'Type',
      render: (row) => (
        <span className="font-medium text-ink-primary">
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
      render: (row) => (
        <p className="max-w-xs truncate text-xs text-ink-secondary">{row.reason}</p>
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
      key: 'reviewNote',
      label: 'Reviewer note',
      render: (row) => (
        <span className="text-xs text-ink-muted">{row.reviewNote || '—'}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (row) =>
        row.status === 'pending' ? (
          <Button variant="secondary" size="sm" onClick={() => handleCancelLeave(row._id)}>
            Cancel
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Attendance & leaves
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Daily check-in/check-out, monthly logs, and leave request tracking.
          </p>
        </div>

        <Button onClick={() => setLeaveModalOpen(true)}>
          <CalendarPlus className="h-4 w-4" />
          Request leave
        </Button>
      </div>

      <AttendanceCheckCard
        todayState={todayState}
        onCheckIn={handleCheckIn}
        onCheckOut={handleCheckOut}
        loading={actionLoading}
      />

      <StatStrip items={statItems} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-subtle bg-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab('monthly')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              activeTab === 'monthly'
                ? 'bg-brand text-surface'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Monthly Attendance
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('leaves')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
              activeTab === 'leaves'
                ? 'bg-brand text-surface'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <span>Leave Requests</span>
            {(summary.pendingLeaves ?? 0) > 0 ? (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === 'leaves'
                    ? 'bg-surface/20 text-surface'
                    : 'bg-warning-bg text-warning'
                }`}
              >
                {summary.pendingLeaves}
              </span>
            ) : null}
          </button>
        </div>

        {activeTab === 'monthly' ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="month"
              value={month}
              onChange={(e) => {
                setMonth(e.target.value);
                setMonthlyPage(1);
              }}
              className="h-10 rounded-xl border border-subtle bg-surface px-3 text-xs font-medium text-ink-primary focus:border-brand focus:outline-none"
            />
            <div className="w-40">
              <Select
                value={monthlyStatus}
                onChange={(e) => {
                  setMonthlyStatus(e.target.value);
                  setMonthlyPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="half_day">Half Day</option>
                <option value="on_leave">On Leave</option>
              </Select>
            </div>
          </div>
        ) : (
          <div className="w-44">
            <Select
              value={leaveStatusFilter}
              onChange={(e) => {
                setLeaveStatusFilter(e.target.value);
                setLeavePage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </div>
        )}
      </div>

      {activeTab === 'monthly' ? (
        <>
          <DataTable
            columns={attendanceColumns}
            rows={monthlyData.items}
            loading={monthlyLoading}
            emptyTitle="No attendance records"
            emptyDescription="Your check-ins and approved leaves for this month will appear here."
          />
          <Pagination pagination={monthlyData.pagination} onPageChange={setMonthlyPage} />
        </>
      ) : (
        <>
          <DataTable
            columns={leaveColumns}
            rows={leavesData.items}
            loading={leavesLoading}
            emptyTitle="No leave requests"
            emptyDescription="Submit a leave request whenever you need time off."
          />
          <Pagination pagination={leavesData.pagination} onPageChange={setLeavePage} />
        </>
      )}

      <LeaveRequestModal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        onSubmit={handleCreateLeave}
        submitting={submittingLeave}
      />
    </div>
  );
}
