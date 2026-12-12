import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Phone, PhoneMissed, Video } from 'lucide-react';
import { Avatar, Badge, Button, DataTable, Pagination } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { formatDate, formatTime } from '../../../utils/formatters';
import { useCall } from '../hooks/useCall';
import { useCallSocket } from '../hooks/useCallSocket';
import { callApi } from '../services/callApi';

export function MissedCallsPage() {
  const { startCall, isBusyInCall } = useCall();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadMissed = useCallback(async () => {
    setLoading(true);
    try {
      const res = await callApi.getMissed({ page, limit: 15 });
      setItems(res.data?.items || []);
      setPagination(res.data?.pagination || null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, toast]);

  useEffect(() => {
    loadMissed();
  }, [loadMissed]);

  useCallSocket({
    onCallMissed: loadMissed,
  });

  const columns = [
    {
      key: 'caller',
      label: 'Caller',
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar user={row.caller} size="md" />
          <div>
            <p className="text-xs font-semibold text-ink-primary">{row.caller?.name || 'Teammate'}</p>
            <p className="text-[11px] text-ink-muted">
              {row.caller?.department || row.caller?.email}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'callType',
      label: 'Type',
      render: (row) => (
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-danger-bg px-2.5 py-1 text-xs font-medium capitalize text-danger">
          <PhoneMissed className="h-3.5 w-3.5" />
          Missed {row.callType}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: () => <Badge tone="danger" label="Missed" />,
    },
    {
      key: 'createdAt',
      label: 'When',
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
      render: (row) => (
        <div className="inline-flex items-center justify-end gap-1.5">
          <Button
            size="sm"
            variant="secondary"
            disabled={isBusyInCall}
            onClick={() => startCall({ receiverId: row.caller?._id, callType: 'audio' })}
          >
            <Phone className="h-3.5 w-3.5" />
            Audio
          </Button>
          <Button
            size="sm"
            disabled={isBusyInCall}
            onClick={() => startCall({ receiverId: row.caller?._id, callType: 'video' })}
          >
            <Video className="h-3.5 w-3.5" />
            Video
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            Missed calls
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Unanswered incoming audio and video calls from your teammates.
          </p>
        </div>

        <Link
          to="/calls"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-subtle bg-surface px-3 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to calls
        </Link>
      </div>

      <DataTable
        columns={columns}
        rows={items}
        loading={loading}
        emptyTitle="No missed calls"
        emptyDescription="You have not missed any calls."
      />

      <Pagination pagination={pagination} onPageChange={setPage} />
    </div>
  );
}
