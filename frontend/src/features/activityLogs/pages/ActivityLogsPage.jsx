import { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Avatar, Badge, DataTable, Pagination, Select } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { activityLogService } from '../../../services/activityLogService';
import { formatDate, formatTime, ROLE_LABELS } from '../../../utils/formatters';

const ACTION_TONES = {
  USER_CREATED: 'success',
  USER_DELETED: 'danger',
  PASSWORD_RESET: 'warning',
  PASSWORD_CHANGED: 'info',
  TASK_CREATED: 'lavender',
  TASK_REASSIGNED: 'lavender',
  TASK_DELETED: 'danger',
  TASK_STATUS_UPDATED: 'info',
  TASK_REVIEWED: 'lavender',
  BULK_USERS_IMPORTED: 'success',
  REPORT_GENERATED: 'info',
  LEAVE_REVIEWED: 'success',
  SETTINGS_UPDATED: 'warning',
};

export function ActivityLogsPage() {
  const toast = useToast();

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    entityType: '',
    action: '',
    startDate: '',
    page: 1,
  });

  const debouncedSearch = useDebounce(filters.search, 250);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await activityLogService.list({
        page: filters.page,
        limit: 20,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(filters.entityType ? { entityType: filters.entityType } : {}),
        ...(filters.action ? { action: filters.action } : {}),
        ...(filters.startDate ? { startDate: filters.startDate } : {}),
      });
      setLogs(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters.action, filters.entityType, filters.page, filters.startDate, toast]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'actor',
      label: 'Performed by',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar user={row.actor} size="md" />
          <div>
            <p className="text-xs font-semibold text-ink-primary">{row.actor?.name || 'System'}</p>
            <p className="text-[11px] text-ink-muted">
              {ROLE_LABELS[row.actor?.role] || row.actor?.email || 'Automated'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <Badge
          tone={ACTION_TONES[row.action] || 'neutral'}
          label={row.action.replace(/_/g, ' ')}
        />
      ),
    },
    {
      key: 'entityType',
      label: 'Module',
      render: (row) => (
        <span className="text-xs font-medium capitalize text-ink-secondary">{row.entityType}</span>
      ),
    },
    {
      key: 'description',
      label: 'Details',
      render: (row) => <p className="max-w-md text-xs text-ink-primary">{row.description}</p>,
    },
    {
      key: 'createdAt',
      label: 'When',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-ink-muted">
          {formatDate(row.createdAt)} • {formatTime(row.createdAt)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          Activity logs
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Complete audit trail showing who performed each user, task, password, and system action and when.
        </p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search audit descriptions..."
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
            }
            className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
        </div>

        <Select
          value={filters.entityType}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, entityType: e.target.value, page: 1 }))
          }
        >
          <option value="">All modules</option>
          <option value="user">User</option>
          <option value="task">Task</option>
          <option value="leave">Leave</option>
          <option value="announcement">Announcement</option>
          <option value="settings">Settings</option>
        </Select>

        <Select
          value={filters.action}
          onChange={(e) => setFilters((prev) => ({ ...prev, action: e.target.value, page: 1 }))}
        >
          <option value="">All actions</option>
          <option value="USER_CREATED">User Created</option>
          <option value="USER_UPDATED">User Updated</option>
          <option value="USER_STATUS_CHANGED">User Status Changed</option>
          <option value="USER_DELETED">User Deleted</option>
          <option value="PASSWORD_RESET">Password Reset</option>
          <option value="PASSWORD_CHANGED">Password Changed</option>
          <option value="TASK_CREATED">Task Assigned</option>
          <option value="TASK_UPDATED">Task Updated</option>
          <option value="TASK_REASSIGNED">Task Reassigned</option>
          <option value="TASK_STATUS_UPDATED">Task Status Updated</option>
          <option value="TASK_REVIEWED">Task Work Reviewed</option>
          <option value="BULK_USERS_IMPORTED">Bulk Users Imported</option>
          <option value="REPORT_GENERATED">Report Generated</option>
          <option value="TASK_DELETED">Task Deleted</option>
          <option value="LEAVE_REVIEWED">Leave Reviewed</option>
          <option value="SETTINGS_UPDATED">Settings Updated</option>
        </Select>

        <input
          type="date"
          value={filters.startDate}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, startDate: e.target.value, page: 1 }))
          }
          title="From date"
          className="h-10 w-full rounded-xl border border-subtle bg-surface px-3 text-sm text-ink-primary focus:border-brand focus:outline-none"
        />
      </div>

      <DataTable
        columns={columns}
        rows={logs}
        loading={loading}
        emptyTitle="No activity logs recorded yet"
        emptyDescription="Audit entries will appear automatically as users and tasks are managed."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />
    </div>
  );
}
