import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { Button, Card, Input, Skeleton } from '../../../components/ui';
import { useToast } from '../../../context/ToastContext';
import { settingsService } from '../../../services/settingsService';
import { formatDate, formatTime } from '../../../utils/formatters';

export function SettingsPage() {
  const toast = useToast();

  const [form, setForm] = useState({
    organizationName: 'OpsCore ERP',
    workStartTime: '09:30',
    lateGraceMinutes: 15,
    halfDayMinMinutes: 240,
    deadlineReminderHours: 24,
    enableDeadlineReminders: true,
    enableOverdueAlerts: true,
  });
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await settingsService.get();
      const s = res.data;
      setForm({
        organizationName: s.organizationName || 'OpsCore ERP',
        workStartTime: s.workStartTime || '09:30',
        lateGraceMinutes: s.lateGraceMinutes ?? 15,
        halfDayMinMinutes: s.halfDayMinMinutes ?? 240,
        deadlineReminderHours: s.deadlineReminderHours ?? 24,
        enableDeadlineReminders: Boolean(s.enableDeadlineReminders),
        enableOverdueAlerts: Boolean(s.enableOverdueAlerts),
      });
      setMeta({ updatedAt: s.updatedAt, updatedBy: s.updatedBy });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await settingsService.update({
        ...form,
        lateGraceMinutes: Number(form.lateGraceMinutes),
        halfDayMinMinutes: Number(form.halfDayMinMinutes),
        deadlineReminderHours: Number(form.deadlineReminderHours),
      });
      setMeta({ updatedAt: res.data.updatedAt, updatedBy: res.data.updatedBy });
      toast.success(res.message || 'Settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          System settings
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Configure attendance shift policies, late arrival thresholds, and automated notification rules.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Organization & attendance policy">
              <div className="space-y-4">
                <Input
                  label="Organization name"
                  required
                  value={form.organizationName}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, organizationName: e.target.value }))
                  }
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="Shift start time"
                    type="time"
                    required
                    value={form.workStartTime}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, workStartTime: e.target.value }))
                    }
                  />
                  <Input
                    label="Late grace period (mins)"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={form.lateGraceMinutes}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, lateGraceMinutes: e.target.value }))
                    }
                  />
                </div>
                <Input
                  label="Half-day minimum work (mins)"
                  type="number"
                  min={60}
                  max={480}
                  required
                  value={form.halfDayMinMinutes}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, halfDayMinMinutes: e.target.value }))
                  }
                />
              </div>
            </Card>

            <Card title="Notification & deadline rules">
              <div className="space-y-4">
                <Input
                  label="Deadline reminder lead time (hours)"
                  type="number"
                  min={1}
                  max={168}
                  required
                  value={form.deadlineReminderHours}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, deadlineReminderHours: e.target.value }))
                  }
                />

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-surface-muted/40 p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">
                      Enable deadline reminders
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Notify assignees before tasks reach due dates
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.enableDeadlineReminders}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        enableDeadlineReminders: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-brand"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-subtle bg-surface-muted/40 p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">Enable overdue alerts</p>
                    <p className="text-[11px] text-ink-muted">
                      Notify assignees and creators when tasks pass due date
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.enableOverdueAlerts}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, enableOverdueAlerts: e.target.checked }))
                    }
                    className="h-4 w-4 accent-brand"
                  />
                </label>
              </div>
            </Card>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-subtle bg-surface px-5 py-4">
            <p className="text-xs text-ink-muted">
              {meta?.updatedAt
                ? `Last updated ${formatDate(meta.updatedAt)} at ${formatTime(meta.updatedAt)}${
                    meta.updatedBy?.name ? ` by ${meta.updatedBy.name}` : ''
                  }`
                : 'Default system configuration active'}
            </p>
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save settings'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
