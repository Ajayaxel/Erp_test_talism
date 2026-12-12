import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  Eye,
  Plus,
  Search,
  Users,
  Video,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  Input,
  Modal,
  MultiSelectDropdown,
  Pagination,
  Select,
  Textarea,
} from '../../../components/ui';
import { useSocket } from '../../../context/SocketContext';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { formatDate, formatTime } from '../../../utils/formatters';
import { callApi } from '../../calls/services/callApi';
import { formatCallDuration } from '../../calls/utils/callHelpers';
import { meetingApi } from '../services/meetingApi';

const STATUS_LABELS = {
  active: 'Live Now',
  scheduled: 'Scheduled',
  ended: 'Ended',
};

export function MeetingsPage() {
  const navigate = useNavigate();
  const { socket } = useSocket();
  const toast = useToast();

  const [meetings, setMeetings] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', status: '', page: 1, limit: 12 });

  const [createOpen, setCreateOpen] = useState(false);
  const [directory, setDirectory] = useState([]);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    invitedUsers: [],
    scheduledFor: '',
  });

  const debouncedSearch = useDebounce(filters.search, 250);

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: filters.limit,
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
        ...(filters.status ? { status: filters.status } : {}),
      };
      const res = await meetingApi.list(params);
      setMeetings(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, filters.limit, filters.page, filters.status, toast]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings]);

  useEffect(() => {
    if (!createOpen) return;
    callApi
      .getDirectory()
      .then((res) => setDirectory(res.data || []))
      .catch(() => {});
  }, [createOpen]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => loadMeetings();
    socket.on('meeting:invited', refresh);
    socket.on('meeting:updated', refresh);
    socket.on('meeting:ended', refresh);
    return () => {
      socket.off('meeting:invited', refresh);
      socket.off('meeting:updated', refresh);
      socket.off('meeting:ended', refresh);
    };
  }, [loadMeetings, socket]);

  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await meetingApi.create({
        title: form.title,
        description: form.description,
        invitedUsers: form.invitedUsers,
        scheduledFor: form.scheduledFor || null,
      });
      toast.success('Group meeting created');
      setCreateOpen(false);
      setForm({ title: '', description: '', invitedUsers: [], scheduledFor: '' });
      navigate(`/meetings/${res.data._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const inviteOptions = directory.map((emp) => ({
    value: emp._id,
    label: emp.name,
    sublabel: emp.department ? `${emp.department} • ${emp.email}` : emp.email,
    avatarUrl: emp.avatarUrl,
  }));

  const columns = [
    {
      key: 'title',
      label: 'Meeting',
      render: (row) => (
        <div className="max-w-xs">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold text-ink-primary">{row.title}</span>
            <Badge tone="lavender" label={row.meetingCode} />
          </div>
          <p className="mt-0.5 truncate text-xs text-ink-muted">
            {row.description || 'Group video conference'}
          </p>
        </div>
      ),
    },
    {
      key: 'host',
      label: 'Host',
      render: (row) => (
        <div className="flex items-center gap-2.5">
          <Avatar user={row.host} size="md" />
          <div>
            <p className="text-xs font-semibold text-ink-primary">{row.host?.name}</p>
            <p className="text-[11px] text-ink-muted">{row.host?.department || row.host?.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'invitedUsers',
      label: 'Participants',
      render: (row) => (
        <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <Users className="h-3.5 w-3.5 text-ink-muted" />
          <span>{(row.invitedUsers || []).length + 1} invited</span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          value={row.status === 'active' ? 'ongoing' : row.status}
          label={STATUS_LABELS[row.status] || row.status}
        />
      ),
    },
    {
      key: 'durationSeconds',
      label: 'Duration / Schedule',
      render: (row) =>
        row.status === 'ended' ? (
          <span className="font-mono text-xs text-ink-secondary">
            {formatCallDuration(row.durationSeconds)}
          </span>
        ) : row.scheduledFor ? (
          <span className="inline-flex items-center gap-1 text-xs text-ink-secondary">
            <CalendarClock className="h-3.5 w-3.5 text-ink-muted" />
            {formatDate(row.scheduledFor)} {formatTime(row.scheduledFor)}
          </span>
        ) : (
          <span className="text-xs text-ink-muted">Instant room</span>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => navigate(`/meetings/${row._id}`)}
          >
            <Eye className="h-3.5 w-3.5" />
            Details
          </Button>
          {row.status !== 'ended' ? (
            <Button size="sm" onClick={() => navigate(`/meetings/${row._id}?join=1`)}>
              <Video className="h-3.5 w-3.5" />
              Join
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Group meetings
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Host multi-participant LiveKit video conferences, share screens, and review meeting history.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New group meeting
        </Button>
      </div>

      <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            placeholder="Search by meeting title or code..."
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))}
            className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
          />
        </div>

        <Select
          value={filters.status}
          onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))}
        >
          <option value="">All meetings</option>
          <option value="active">Live Now</option>
          <option value="scheduled">Scheduled</option>
          <option value="ended">Ended / History</option>
        </Select>
      </div>

      <DataTable
        columns={columns}
        rows={meetings}
        loading={loading}
        onRowClick={(row) => navigate(`/meetings/${row._id}`)}
        emptyTitle="No group meetings found"
        emptyDescription="Create a new group meeting and invite team members to collaborate."
      />

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create group meeting"
        subtitle="Generate a unique LiveKit meeting room and invite teammates."
        size="lg"
      >
        <form onSubmit={handleCreateMeeting} className="space-y-4">
          <Input
            label="Meeting title"
            placeholder="Weekly Engineering Sync"
            required
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          />

          <Textarea
            label="Agenda / Description"
            rows={3}
            placeholder="Topics to cover..."
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
          />

          <Input
            label="Schedule date & time (optional — leave empty for instant meeting)"
            type="datetime-local"
            value={form.scheduledFor}
            onChange={(e) => setForm((prev) => ({ ...prev, scheduledFor: e.target.value }))}
          />

          <MultiSelectDropdown
            label={`Invite employees (${form.invitedUsers.length} selected)`}
            placeholder="Select teammates..."
            options={inviteOptions}
            value={form.invitedUsers}
            onChange={(nextIds) => setForm((prev) => ({ ...prev, invitedUsers: nextIds }))}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating...' : 'Create meeting'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
