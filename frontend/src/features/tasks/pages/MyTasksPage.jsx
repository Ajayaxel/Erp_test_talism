import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Search } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  Pagination,
  Select,
} from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { taskService } from '../../../services/taskService';
import {
  formatDate,
  PRIORITY_LABELS,
  REVIEW_STATUS_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';
import { TaskDetailModal } from '../components/TaskModals';

export function MyTasksPage() {
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    priority: '',
    status: '',
    sortBy: 'dueDate',
    sortOrder: 'asc',
    page: 1,
    limit: 10,
  });

  const [selectedTask, setSelectedTask] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const debouncedSearch = useDebounce(filters.search, 250);

  const fetchMyTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(filters.priority ? { priority: filters.priority } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      };
      const res = await taskService.listMyTasks(params);
      setTasks(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    filters.limit,
    filters.page,
    filters.priority,
    filters.sortBy,
    filters.sortOrder,
    filters.status,
    toast,
  ]);

  useEffect(() => {
    fetchMyTasks();
  }, [fetchMyTasks]);

  const handleSort = (key) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: key,
      sortOrder: prev.sortBy === key && prev.sortOrder === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  };

  const handleStatusChange = async (taskId, status) => {
    setUpdatingStatus(true);
    try {
      const res = await taskService.updateStatus(taskId, status);
      if (selectedTask?._id === taskId) {
        setSelectedTask(res.data);
      }
      toast.success(`Task marked as ${STATUS_LABELS[status] || status}`);
      await fetchMyTasks();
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
      await fetchMyTasks();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const columns = [
    {
      key: 'title',
      label: 'Task',
      sortable: true,
      render: (row) => (
        <div className="max-w-xs">
          <p className="truncate font-medium text-ink-primary">{row.title}</p>
          {row.reviewStatus === 'rejected' && row.rejectionReason ? (
            <p className="truncate text-xs font-medium text-danger">
              Rejected: {row.rejectionReason}
            </p>
          ) : (
            <p className="truncate text-xs text-ink-muted">{row.description || 'No description'}</p>
          )}
        </div>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      sortable: true,
      render: (row) => (
        <Badge value={row.priority} label={PRIORITY_LABELS[row.priority] || row.priority} />
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (row) => {
        const reviewState =
          row.reviewStatus && row.reviewStatus !== 'none'
            ? row.reviewStatus
            : row.status === 'completed'
              ? 'pending_review'
              : null;
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge value={row.status} label={STATUS_LABELS[row.status] || row.status} />
            {reviewState ? (
              <Badge value={reviewState} label={REVIEW_STATUS_LABELS[reviewState] || reviewState} />
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'progress',
      label: 'Progress',
      render: (row) => {
        const pct = row.progress ?? (row.status === 'completed' ? 100 : 0);
        return (
          <div className="flex w-28 items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted">
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-[11px] font-medium text-ink-secondary tabular-nums">{pct}%</span>
          </div>
        );
      },
    },
    {
      key: 'dueDate',
      label: 'Due date',
      sortable: true,
      render: (row) => <span className="text-xs text-ink-secondary">{formatDate(row.dueDate)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <Button variant="secondary" size="sm" onClick={() => setSelectedTask(row)}>
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          {row.status !== 'completed' && row.status !== 'cancelled' ? (
            <Button
              variant="soft"
              size="sm"
              onClick={() => handleStatusChange(row._id, 'completed')}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {row.reviewStatus === 'rejected' ? 'Resubmit' : 'Complete'}
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">My tasks</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Track your assigned responsibilities, update progress, and mark tasks completed.
        </p>
      </div>

      <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search your assigned tasks..."
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
            }
            className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-lavender focus:outline-none"
          />
        </div>

        <Select
          value={filters.priority}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, priority: e.target.value, page: 1 }))
          }
        >
          <option value="">All priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </Select>

        <Select
          value={filters.status}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
          }
        >
          <option value="">All statuses</option>
          <option value="assigned">Assigned</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={tasks}
        loading={loading}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={handleSort}
        onRowClick={(row) => setSelectedTask(row)}
        emptyTitle="No assigned tasks"
        emptyDescription="Tasks assigned to you will appear here."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />

      <TaskDetailModal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onStatusChange={handleStatusChange}
        onAddComment={handleAddComment}
        onTaskUpdated={(updated) => {
          setSelectedTask(updated);
          fetchMyTasks();
        }}
        updatingStatus={updatingStatus}
      />
    </div>
  );
}
