import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCheck,
  Clock,
  KeyRound,
  Megaphone,
  MessageSquare,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useSocket } from '../../../context/SocketContext';
import { useToast } from '../../../context/ToastContext';
import { notificationService } from '../../../services/notificationService';
import { formatDate, formatTime } from '../../../utils/formatters';

const TYPE_META = {
  task_assigned: { label: 'Task Assigned', tone: 'info', Icon: Bell },
  task_deadline_reminder: { label: 'Deadline Reminder', tone: 'warning', Icon: Clock },
  task_overdue: { label: 'Overdue Task', tone: 'danger', Icon: AlertTriangle },
  task_completed: { label: 'Task Submitted', tone: 'success', Icon: Check },
  task_approved: { label: 'Work Accepted', tone: 'success', Icon: CheckCheck },
  task_rejected: { label: 'Work Rejected', tone: 'danger', Icon: AlertTriangle },
  task_reassigned: { label: 'Task Reassigned', tone: 'lavender', Icon: RefreshCw },
  password_reset: { label: 'Password Reset', tone: 'warning', Icon: KeyRound },
  announcement: { label: 'Announcement', tone: 'lavender', Icon: Megaphone },
  new_message: { label: 'New Message', tone: 'info', Icon: MessageSquare },
  call_missed: { label: 'Missed Call', tone: 'danger', Icon: AlertTriangle },
  meeting_invite: { label: 'Meeting Invite', tone: 'lavender', Icon: Bell },
};

export function NotificationsPage() {
  const { isSuperAdmin } = useAuth();
  const { socket, setUnreadNotifications } = useSocket();
  const navigate = useNavigate();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState('inbox');
  const [filters, setFilters] = useState({ type: '', isRead: '', page: 1 });

  const [announceOpen, setAnnounceOpen] = useState(false);
  const [announceForm, setAnnounceForm] = useState({
    title: '',
    message: '',
    targetRole: 'all',
  });
  const [sendingAnnouncement, setSendingAnnouncement] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        page: filters.page,
        limit: 15,
        ...(filters.type ? { type: filters.type } : {}),
        ...(filters.isRead ? { isRead: filters.isRead } : {}),
      };
      const res =
        isSuperAdmin && scope === 'team'
          ? await notificationService.listTeam(params)
          : await notificationService.list(params);
      setItems(res.data?.items || []);
      setPagination(res.data?.pagination || null);
      if (scope === 'inbox') {
        setUnreadNotifications(res.data?.unreadCount ?? 0);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters, isSuperAdmin, scope, setUnreadNotifications, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleNew = () => {
      loadNotifications();
    };
    socket.on('notification:new', handleNew);
    return () => socket.off('notification:new', handleNew);
  }, [loadNotifications, socket]);

  const handleMarkRead = async (id) => {
    try {
      await notificationService.markRead(id);
      setItems((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadNotifications((prev) => Math.max(0, prev - 1));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await notificationService.markAllRead();
      toast.success(res.message || 'All notifications marked as read');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotifications(0);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id, wasUnread) => {
    try {
      await notificationService.remove(id);
      setItems((prev) => prev.filter((n) => n._id !== id));
      if (wasUnread) setUnreadNotifications((prev) => Math.max(0, prev - 1));
      toast.success('Notification removed');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSyncReminders = async () => {
    setSyncing(true);
    try {
      const res = await notificationService.syncReminders();
      toast.success(res.message || 'Reminders synced');
      await loadNotifications();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleSendAnnouncement = async (e) => {
    e.preventDefault();
    setSendingAnnouncement(true);
    try {
      const res = await notificationService.sendAnnouncement(announceForm);
      toast.success(res.message || 'Announcement published');
      setAnnounceOpen(false);
      setAnnounceForm({ title: '', message: '', targetRole: 'all' });
      if (isSuperAdmin) {
        setScope('team');
        setFilters((prev) => ({ ...prev, page: 1 }));
      }
      await loadNotifications();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSendingAnnouncement(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Notifications
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Task assignments, deadline reminders, overdue alerts, password resets, and announcements.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </Button>
          {isSuperAdmin ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSyncReminders}
                disabled={syncing}
              >
                <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
                Sync reminders
              </Button>
              <Button size="sm" onClick={() => setAnnounceOpen(true)}>
                <Megaphone className="h-4 w-4" />
                Announce
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {/* Scope Tabs + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-subtle bg-surface p-4">
        {isSuperAdmin ? (
          <div className="inline-flex rounded-xl border border-subtle bg-surface-muted/50 p-1">
            <button
              type="button"
              onClick={() => {
                setScope('inbox');
                setFilters((prev) => ({ ...prev, page: 1 }));
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                scope === 'inbox'
                  ? 'bg-brand text-surface'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              My Inbox
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('team');
                setFilters((prev) => ({ ...prev, page: 1 }));
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition ${
                scope === 'team'
                  ? 'bg-brand text-surface'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Sent & Team Feed
            </button>
          </div>
        ) : null}

        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <Select
            value={filters.type}
            onChange={(e) => setFilters((prev) => ({ ...prev, type: e.target.value, page: 1 }))}
          >
            <option value="">All notification types</option>
            <option value="task_assigned">Task Assigned</option>
            <option value="task_deadline_reminder">Deadline Reminder</option>
            <option value="task_overdue">Task Overdue</option>
            <option value="task_completed">Task Submitted</option>
            <option value="task_approved">Work Accepted</option>
            <option value="task_rejected">Work Rejected</option>
            <option value="task_reassigned">Task Reassigned</option>
            <option value="password_reset">Password Reset</option>
            <option value="announcement">Admin Announcement</option>
            <option value="new_message">New Message</option>
            <option value="call_missed">Missed Call</option>
            <option value="meeting_invite">Meeting Invite</option>
          </Select>

          <Select
            value={filters.isRead}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, isRead: e.target.value, page: 1 }))
            }
          >
            <option value="">All states</option>
            <option value="false">Unread only</option>
            <option value="true">Read only</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-20 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications"
          description="You are all caught up. Task updates, reminders, and announcements will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const meta = TYPE_META[item.type] || TYPE_META.task_assigned;
            const Icon = meta.Icon;

            return (
              <div
                key={item._id}
                className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4 transition ${
                  item.isRead
                    ? 'border-subtle bg-surface'
                    : 'border-brand/30 bg-accent-banner'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-ink-primary">{item.title}</h3>
                      <Badge tone={meta.tone} label={meta.label} />
                      {!item.isRead ? (
                        <span className="h-2 w-2 rounded-full bg-brand" title="Unread" />
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-ink-secondary">{item.message}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                      <span>
                        {formatDate(item.createdAt)} at {formatTime(item.createdAt)}
                      </span>
                      {item.sender?.name ? (
                        <span className="inline-flex items-center gap-1">
                          <span>• From</span>
                          <Avatar user={item.sender} size="xs" />
                          <span>{item.sender.name}</span>
                        </span>
                      ) : null}
                      {scope === 'team' && item.recipient?.name ? (
                        <span className="inline-flex items-center gap-1">
                          <span>• To</span>
                          <Avatar user={item.recipient} size="xs" />
                          <span>{item.recipient.name}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                {scope === 'inbox' ? (
                  <div className="flex items-center gap-1.5">
                    {item.type === 'new_message' ? (
                      <Button variant="soft" size="sm" onClick={() => navigate('/messages')}>
                        Open chat
                      </Button>
                    ) : null}
                    {!item.isRead ? (
                      <Button variant="secondary" size="sm" onClick={() => handleMarkRead(item._id)}>
                        Mark read
                      </Button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleDelete(item._id, !item.isRead)}
                      className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg hover:text-danger"
                      title="Delete notification"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <Badge
                    tone={item.isRead ? 'success' : 'neutral'}
                    label={item.isRead ? 'Read' : 'Unread'}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}

      <Pagination
        pagination={pagination}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
      />

      <Modal
        open={announceOpen}
        onClose={() => setAnnounceOpen(false)}
        title="Publish admin announcement"
        subtitle="Broadcast an instant notification to your organization."
      >
        <form onSubmit={handleSendAnnouncement} className="space-y-4">
          <Input
            label="Announcement title"
            required
            placeholder="e.g. Monthly Sprint Review Schedule"
            value={announceForm.title}
            onChange={(e) => setAnnounceForm((prev) => ({ ...prev, title: e.target.value }))}
          />

          <Select
            label="Target audience"
            value={announceForm.targetRole}
            onChange={(e) =>
              setAnnounceForm((prev) => ({ ...prev, targetRole: e.target.value }))
            }
          >
            <option value="all">All active users</option>
            <option value="user">Employees only</option>
            <option value="super_admin">Super Admins only</option>
          </Select>

          <Textarea
            label="Message"
            required
            rows={4}
            placeholder="Write the announcement details..."
            value={announceForm.message}
            onChange={(e) => setAnnounceForm((prev) => ({ ...prev, message: e.target.value }))}
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              variant="secondary"
              onClick={() => setAnnounceOpen(false)}
              disabled={sendingAnnouncement}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={sendingAnnouncement}>
              {sendingAnnouncement ? 'Sending...' : 'Send announcement'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
