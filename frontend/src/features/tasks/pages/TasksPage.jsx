import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Pagination,
  Select,
} from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { taskService } from '../../../services/taskService';
import { userService } from '../../../services/userService';
import {
  formatDate,
  PRIORITY_LABELS,
  REVIEW_STATUS_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';
import { TaskDetailModal, TaskFormModal } from '../components/TaskModals';

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    assignedTo: '',
    priority: '',
    status: '',
    reviewStatus: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  const [formOpen, setFormOpen] = useState(searchParams.get('create') === '1');
  const [editingTask, setEditingTask] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedTask, setSelectedTask] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setEditingTask(null);
      setFormOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    userService
      .list({ limit: 100, status: 'active', role: 'user' })
      .then((res) => setUsers(res.data?.items || []))
      .catch(() => {});
  }, []);

  const debouncedSearch = useDebounce(filters.search, 250);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(filters.assignedTo ? { assignedTo: filters.assignedTo } : {}),
        ...(filters.priority ? { priority: filters.priority } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.reviewStatus ? { reviewStatus: filters.reviewStatus } : {}),
      };
      const res = await taskService.list(params);
      setTasks(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    filters.assignedTo,
    filters.limit,
    filters.page,
    filters.priority,
    filters.reviewStatus,
    filters.sortBy,
    filters.sortOrder,
    filters.status,
    toast,
  ]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const handleSort = (key) => {
    setFilters((prev) => ({
      ...prev,
      sortBy: key,
      sortOrder: prev.sortBy === key && prev.sortOrder === 'asc' ? 'desc' : 'asc',
      page: 1,
    }));
  };

  const handleFormSubmit = async (payload) => {
    setSubmitting(true);
    try {
      if (editingTask) {
        await taskService.update(editingTask._id, payload);
        toast.success('Task updated successfully');
      } else {
        await taskService.create(payload);
        toast.success('Task created and assigned');
      }
      setFormOpen(false);
      setEditingTask(null);
      await fetchTasks();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (taskId, status) => {
    setUpdatingStatus(true);
    try {
      const res = await taskService.updateStatus(taskId, status);
      if (selectedTask?._id === taskId) {
        setSelectedTask(res.data);
      }
      toast.success('Task status updated');
      await fetchTasks();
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
      toast.success('Progress update added');
      await fetchTasks();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await taskService.remove(deleteTarget._id);
      toast.success(res.message || 'Task deleted successfully');
      setDeleteTarget(null);
      await fetchTasks();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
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
          <p className="truncate text-xs text-ink-muted">{row.description || 'No description'}</p>
        </div>
      ),
    },
    {
      key: 'assignedTo',
      label: 'Assigned to',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {(row.assignedTo || []).slice(0, 2).map((u) => (
            <span
              key={u._id}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-0.5 pr-2 pl-1 text-[11px] font-medium text-lavender-strong"
            >
              <Avatar user={u} size="xs" />
              <span>{u.name}</span>
            </span>
          ))}
          {(row.assignedTo || []).length > 2 ? (
            <span className="text-[11px] text-ink-muted">+{row.assignedTo.length - 2}</span>
          ) : null}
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
        <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {row.status === 'completed' && row.reviewStatus !== 'approved' ? (
            <Button
              size="sm"
              variant="soft"
              onClick={() => setSelectedTask(row)}
              title="Accept or reject submitted work"
            >
              Review
            </Button>
          ) : null}
          <button
            type="button"
            onClick={() => setSelectedTask(row)}
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
            title="View task details"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTask(row);
              setFormOpen(true);
            }}
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
            title="Edit & reassign task"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(row)}
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg hover:text-danger"
            title="Delete task"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Task management
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Assign tasks to one or multiple users, set priorities, and monitor completion.
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingTask(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Create task
        </Button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search tasks by title or description..."
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
            }
            className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-lavender focus:outline-none"
          />
        </div>

        <Select
          value={filters.assignedTo}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, assignedTo: e.target.value, page: 1 }))
          }
        >
          <option value="">All users</option>
          {users.map((u) => (
            <option key={u._id} value={u._id}>
              {u.name}
            </option>
          ))}
        </Select>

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

        <Select
          value={filters.reviewStatus}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, reviewStatus: e.target.value, page: 1 }))
          }
        >
          <option value="">All reviews</option>
          <option value="pending_review">Pending Review</option>
          <option value="approved">Accepted</option>
          <option value="rejected">Rejected</option>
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
        emptyTitle="No tasks found"
        emptyDescription="Create a new task or adjust your filters."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />

      <TaskFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleFormSubmit}
        users={users}
        initialTask={editingTask}
        submitting={submitting}
      />

      <TaskDetailModal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
        task={selectedTask}
        onStatusChange={handleStatusChange}
        onAddComment={handleAddComment}
        onTaskUpdated={(updated) => {
          setSelectedTask(updated);
          fetchTasks();
        }}
        updatingStatus={updatingStatus}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete task?"
        message="This action will permanently remove the task and its progress updates."
        targetLabel={deleteTarget?.title}
        targetSublabel={deleteTarget ? `Due: ${formatDate(deleteTarget.dueDate)}` : ''}
        confirmLabel="Delete task"
        loading={deleting}
      />
    </div>
  );
}
