import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  RefreshCw,
  Search,
  Video,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Pagination,
  Select,
  Skeleton,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useSocket } from '../../../context/SocketContext';
import { useToast } from '../../../context/ToastContext';
import { useDebounce } from '../../../hooks/useDebounce';
import { formatDate, formatTime, ROLE_LABELS } from '../../../utils/formatters';
import { useCall } from '../hooks/useCall';
import { useCallSocket } from '../hooks/useCallSocket';
import { callApi } from '../services/callApi';
import { CALL_STATUS_META, formatCallDuration, getCallPeer } from '../utils/callHelpers';

export function CallHistoryPage({ defaultTab = 'directory' }) {
  const { user } = useAuth();
  const { onlineUserIds } = useSocket();
  const { startCall, isBusyInCall } = useCall();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directory, setDirectory] = useState([]);
  const [dirLoading, setDirLoading] = useState(true);

  const [historyFilters, setHistoryFilters] = useState({
    search: '',
    callType: '',
    status: '',
    page: 1,
    limit: 12,
  });
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  const debouncedDirSearch = useDebounce(directorySearch, 250);
  const debouncedHistSearch = useDebounce(historyFilters.search, 250);

  const loadDirectory = useCallback(async () => {
    setDirLoading(true);
    try {
      const res = await callApi.getDirectory(
        debouncedDirSearch.trim() ? { search: debouncedDirSearch.trim() } : {}
      );
      setDirectory(res.data || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDirLoading(false);
    }
  }, [debouncedDirSearch, toast]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const params = {
        page: historyFilters.page,
        limit: historyFilters.limit,
        ...(debouncedHistSearch.trim() ? { search: debouncedHistSearch.trim() } : {}),
        ...(historyFilters.callType ? { callType: historyFilters.callType } : {}),
        ...(historyFilters.status ? { status: historyFilters.status } : {}),
      };
      const res = await callApi.getHistory(params);
      setHistory(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setHistoryLoading(false);
    }
  }, [
    debouncedHistSearch,
    historyFilters.callType,
    historyFilters.limit,
    historyFilters.page,
    historyFilters.status,
    toast,
  ]);

  useEffect(() => {
    if (activeTab === 'directory') {
      loadDirectory();
    } else {
      loadHistory();
    }
  }, [activeTab, loadDirectory, loadHistory]);

  const refreshActiveTab = useCallback(() => {
    if (activeTab === 'directory') loadDirectory();
    else loadHistory();
  }, [activeTab, loadDirectory, loadHistory]);

  useCallSocket({
    onIncomingCall: refreshActiveTab,
    onCallAccepted: refreshActiveTab,
    onCallRejected: refreshActiveTab,
    onCallEnded: refreshActiveTab,
    onCallMissed: refreshActiveTab,
    onCallBusy: refreshActiveTab,
  });

  const historyColumns = [
    {
      key: 'peer',
      label: 'Participant',
      render: (row) => {
        const meta = getCallPeer(row, user?._id);
        const peer = meta?.peer || {};
        const isOutgoing = meta?.direction === 'outgoing';
        return (
          <div className="flex items-center gap-3">
            <Avatar user={peer} size="md" />
            <div>
              <div className="flex items-center gap-1.5">
                {isOutgoing ? (
                  <PhoneOutgoing className="h-3.5 w-3.5 text-brand" />
                ) : (
                  <PhoneIncoming className="h-3.5 w-3.5 text-info" />
                )}
                <span className="text-xs font-semibold text-ink-primary">
                  {peer.name || 'Employee'}
                </span>
              </div>
              <p className="text-[11px] text-ink-muted">
                {isOutgoing ? 'Outgoing' : 'Incoming'} • {peer.department || peer.email}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'callType',
      label: 'Type',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-ink-primary">
          {row.callType === 'video' ? (
            <Video className="h-3.5 w-3.5 text-brand" />
          ) : (
            <Phone className="h-3.5 w-3.5 text-brand" />
          )}
          {row.callType}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge value={row.status} label={CALL_STATUS_META[row.status] || row.status} />
      ),
    },
    {
      key: 'durationSeconds',
      label: 'Duration',
      render: (row) => (
        <span className="font-mono text-xs text-ink-secondary tabular-nums">
          {row.durationSeconds > 0 ? formatCallDuration(row.durationSeconds) : '—'}
        </span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Date & time',
      render: (row) => (
        <span className="text-xs text-ink-muted">
          {formatDate(row.createdAt)} • {formatTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Call back',
      align: 'right',
      render: (row) => {
        const meta = getCallPeer(row, user?._id);
        const peerId = meta?.peer?._id;
        if (!peerId) return null;
        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={isBusyInCall}
              onClick={() => startCall({ receiverId: peerId, callType: 'audio' })}
              title="Audio call"
            >
              <Phone className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="soft"
              disabled={isBusyInCall}
              onClick={() => startCall({ receiverId: peerId, callType: 'video' })}
              title="Video call"
            >
              <Video className="h-3.5 w-3.5" />
            </Button>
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
            Calls & directory
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Start encrypted LiveKit audio or video calls with teammates and review call logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/calls/missed"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted hover:text-ink-primary"
          >
            <PhoneMissed className="h-3.5 w-3.5 text-danger" />
            Missed calls
          </Link>
          <Button variant="secondary" size="sm" onClick={refreshActiveTab}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-subtle bg-surface p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('directory')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'directory'
              ? 'bg-brand text-surface'
              : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
          }`}
        >
          Employee Directory
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            activeTab === 'history'
              ? 'bg-brand text-surface'
              : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
          }`}
        >
          Call History
        </button>
      </div>

      {activeTab === 'directory' ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-subtle bg-surface p-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                placeholder="Search employees by name, email, or department..."
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          {dirLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-32" />
              ))}
            </div>
          ) : directory.length === 0 ? (
            <EmptyState
              title="No teammates found"
              description="Try clearing your search filter or check active user accounts."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {directory.map((emp) => {
                const isOnline = onlineUserIds.has(String(emp._id));
                return (
                  <div
                    key={emp._id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-subtle bg-surface p-4 shadow-xs transition hover:border-strong"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="relative shrink-0">
                          <Avatar user={emp} size="xl" />
                          <span
                            className={`absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-surface ${
                              isOnline ? 'bg-success' : 'bg-strong'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-ink-primary">
                            {emp.name}
                          </h3>
                          <p className="truncate text-xs text-ink-muted">
                            {emp.designation || emp.department || ROLE_LABELS[emp.role]}
                          </p>
                          <p className="truncate text-[11px] text-ink-muted">{emp.email}</p>
                        </div>
                      </div>

                      {emp.isBusy ? (
                        <Badge tone="warning" label="In Call" />
                      ) : isOnline ? (
                        <Badge tone="success" label="Online" />
                      ) : (
                        <Badge tone="neutral" label="Offline" />
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-subtle pt-3">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={isBusyInCall || emp.isBusy}
                        onClick={() => startCall({ receiverId: emp._id, callType: 'audio' })}
                      >
                        <Phone className="h-3.5 w-3.5" />
                        Audio
                      </Button>
                      <Button
                        size="sm"
                        disabled={isBusyInCall || emp.isBusy}
                        onClick={() => startCall({ receiverId: emp._id, callType: 'video' })}
                      >
                        <Video className="h-3.5 w-3.5" />
                        Video
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-subtle bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-ink-muted" />
              <input
                type="text"
                placeholder="Search calls by teammate..."
                value={historyFilters.search}
                onChange={(e) =>
                  setHistoryFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
                }
                className="h-10 w-full rounded-xl border border-subtle bg-surface pr-3.5 pl-10 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>

            <Select
              value={historyFilters.callType}
              onChange={(e) =>
                setHistoryFilters((prev) => ({ ...prev, callType: e.target.value, page: 1 }))
              }
            >
              <option value="">All call types</option>
              <option value="audio">Audio</option>
              <option value="video">Video</option>
            </Select>

            <Select
              value={historyFilters.status}
              onChange={(e) =>
                setHistoryFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
              }
            >
              <option value="">All statuses</option>
              <option value="completed">Completed</option>
              <option value="missed">Missed</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
              <option value="busy">Busy</option>
            </Select>
          </div>

          <DataTable
            columns={historyColumns}
            rows={history}
            loading={historyLoading}
            emptyTitle="No call history yet"
            emptyDescription="Initiate an audio or video call from the Employee Directory."
          />

          <Pagination
            pagination={pagination}
            onPageChange={(page) => setHistoryFilters((prev) => ({ ...prev, page }))}
          />
        </div>
      )}
    </div>
  );
}
