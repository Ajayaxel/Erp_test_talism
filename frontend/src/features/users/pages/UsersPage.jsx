import { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  KeyRound,
  Pencil,
  Power,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Pagination,
  Select,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { jobService } from '../../../services/jobService';
import { userService } from '../../../services/userService';
import { formatDate, ROLE_LABELS, STATUS_LABELS } from '../../../utils/formatters';
import {
  BulkImportUsersModal,
  CredentialsModal,
  UserDetailModal,
  UserFormModal,
} from '../components/UserModals';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    role: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [credentials, setCredentials] = useState(null);
  const [detailModal, setDetailModal] = useState({ open: false, loading: false, data: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);

  const debouncedSearch = useDebounce(filters.search, 250);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.role ? { role: filters.role } : {}),
      };
      const res = await userService.list(params);
      setUsers(res.data?.items || []);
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
    filters.role,
    filters.sortBy,
    filters.sortOrder,
    filters.status,
    toast,
  ]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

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
      if (editingUser) {
        await userService.update(editingUser._id, payload);
        toast.success('User updated successfully');
        setFormOpen(false);
        setEditingUser(null);
      } else {
        const res = await userService.create(payload);
        setFormOpen(false);
        setCredentials(res.data);
        toast.success('User created with temporary password');
      }
      await fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (row) => {
    const nextStatus = row.status === 'active' ? 'inactive' : 'active';
    try {
      await userService.updateStatus(row._id, nextStatus);
      toast.success(`User ${nextStatus === 'active' ? 'activated' : 'deactivated'}`);
      await fetchUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleResetPassword = async (row) => {
    try {
      const res = await userService.resetPassword(row._id);
      setCredentials(res.data);
      toast.success('Temporary password reset');
      await fetchUsers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleOpenDetail = async (row) => {
    setDetailModal({ open: true, loading: true, data: null });
    try {
      const res = await userService.getById(row._id);
      setDetailModal({ open: true, loading: false, data: res.data });
    } catch (err) {
      toast.error(err.message);
      setDetailModal({ open: false, loading: false, data: null });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await userService.remove(deleteTarget._id);
      toast.success(res.message || 'User deleted successfully');
      setDeleteTarget(null);
      await fetchUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const handleBulkImport = async (rows) => {
    setBulkImporting(true);
    try {
      const queuedRes = await userService.bulkImport(rows);
      const jobPayload = queuedRes.data;
      if (jobPayload?.queued && jobPayload?.jobId) {
        toast.success(`Bulk import queued (${rows.length} rows)...`);
        const result = await jobService.waitForCompletion(jobPayload.queue, jobPayload.jobId);
        setBulkResult(result);
        toast.success(`Imported ${result.importedCount} user(s)`);
        await fetchUsers();
      } else {
        toast.success(queuedRes.message || 'Bulk import completed');
        setBulkOpen(false);
        await fetchUsers();
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBulkImporting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'User',
      sortable: true,
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar user={row} size="lg" />
          <div>
            <p className="font-medium text-ink-primary">{row.name}</p>
            <p className="text-xs text-ink-muted">{row.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      sortable: true,
      render: (row) => <span className="text-xs text-ink-secondary">{row.department || '—'}</span>,
    },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (row) => <Badge value={row.role} label={ROLE_LABELS[row.role] || row.role} />,
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (row) => (
        <Badge value={row.status} label={STATUS_LABELS[row.status] || row.status} />
      ),
    },
    {
      key: 'createdAt',
      label: 'Created',
      sortable: true,
      render: (row) => <span className="text-xs text-ink-muted">{formatDate(row.createdAt)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => {
        const isSelf = String(row._id) === String(currentUser?._id);
        return (
          <div className="inline-flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => handleOpenDetail(row)}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
              title="View details & assigned tasks"
            >
              <Eye className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingUser(row);
                setFormOpen(true);
              }}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
              title="Edit user"
            >
              <Pencil className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleResetPassword(row)}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-accent-soft hover:text-lavender-strong"
              title="Reset password"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            {!isSelf ? (
              <>
                <button
                  type="button"
                  onClick={() => handleToggleStatus(row)}
                  className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
                  title={row.status === 'active' ? 'Deactivate user' : 'Activate user'}
                >
                  <Power className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(row)}
                  className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg hover:text-danger"
                  title="Delete user"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            User management
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Create accounts with auto-generated temporary passwords, manage roles, and track assignments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => {
              setBulkResult(null);
              setBulkOpen(true);
            }}
          >
            <Upload className="h-4 w-4" />
            Bulk import
          </Button>
          <Button
            onClick={() => {
              setEditingUser(null);
              setFormOpen(true);
            }}
          >
            <UserPlus className="h-4 w-4" />
            Add user
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search by name, email, or department..."
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
            }
            className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-lavender focus:outline-none"
          />
        </div>

        <Select
          value={filters.role}
          onChange={(e) => setFilters((prev) => ({ ...prev, role: e.target.value, page: 1 }))}
        >
          <option value="">All roles</option>
          <option value="user">User</option>
          <option value="super_admin">Super Admin</option>
        </Select>

        <Select
          value={filters.status}
          onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))}
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={users}
        loading={loading}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        onSort={handleSort}
        onRowClick={handleOpenDetail}
        emptyTitle="No users found"
        emptyDescription="Add a new user or clear your active filters."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />

      <UserFormModal
        open={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingUser(null);
        }}
        onSubmit={handleFormSubmit}
        initialUser={editingUser}
        submitting={submitting}
      />

      <CredentialsModal
        open={Boolean(credentials)}
        onClose={() => setCredentials(null)}
        credentials={credentials}
      />

      <UserDetailModal
        open={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, data: null })}
        detail={detailModal.data}
        loading={detailModal.loading}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete user account?"
        message="This action is permanent and will update or remove tasks assigned exclusively to this user."
        targetLabel={deleteTarget?.name}
        targetSublabel={
          deleteTarget ? `${deleteTarget.email} • ${deleteTarget.department || 'Operations'}` : ''
        }
        confirmLabel="Delete user"
        loading={deleting}
      />

      <BulkImportUsersModal
        open={bulkOpen}
        onClose={() => {
          setBulkOpen(false);
          setBulkResult(null);
        }}
        onImport={handleBulkImport}
        importing={bulkImporting}
        result={bulkResult}
      />
    </div>
  );
}
