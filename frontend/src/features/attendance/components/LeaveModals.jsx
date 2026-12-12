import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { Badge, Button, Input, Modal, Select, Textarea } from '../../../components/ui';
import { getTodayDateKey, LEAVE_TYPE_LABELS } from '../../../utils/formatters';

export function LeaveRequestModal({ open, onClose, onSubmit, submitting = false }) {
  const [form, setForm] = useState({
    leaveType: 'casual',
    startDate: getTodayDateKey(),
    endDate: getTodayDateKey(),
    reason: '',
  });

  useEffect(() => {
    if (open) {
      const today = getTodayDateKey();
      setForm({
        leaveType: 'casual',
        startDate: today,
        endDate: today,
        reason: '',
      });
    }
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Submit leave request"
      subtitle="Select leave type, dates, and a brief reason for approval."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Select
          label="Leave type"
          value={form.leaveType}
          onChange={(e) => setForm((prev) => ({ ...prev, leaveType: e.target.value }))}
        >
          <option value="casual">Casual Leave</option>
          <option value="sick">Sick Leave</option>
          <option value="annual">Annual Leave</option>
          <option value="unpaid">Unpaid Leave</option>
        </Select>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            required
            value={form.startDate}
            onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
          />
          <Input
            label="End date"
            type="date"
            required
            min={form.startDate}
            value={form.endDate}
            onChange={(e) => setForm((prev) => ({ ...prev, endDate: e.target.value }))}
          />
        </div>

        <Textarea
          label="Reason"
          required
          rows={3}
          minLength={3}
          placeholder="Briefly explain the reason for leave..."
          value={form.reason}
          onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
        />

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function LeaveReviewModal({ open, onClose, leave, onReview, submitting = false }) {
  const [reviewNote, setReviewNote] = useState('');

  useEffect(() => {
    setReviewNote('');
  }, [leave, open]);

  if (!leave) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Review leave request"
      subtitle={`Submitted by ${leave.user?.name || 'Employee'}`}
    >
      <div className="space-y-4">
        <div className="space-y-2.5 rounded-2xl border border-subtle bg-accent-banner p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-ink-primary">{leave.user?.name}</span>
            <Badge
              tone="lavender"
              label={LEAVE_TYPE_LABELS[leave.leaveType] || leave.leaveType}
            />
          </div>
          <p className="flex items-center gap-1.5 text-ink-secondary">
            <Calendar className="h-3.5 w-3.5 text-brand" />
            <span>
              {leave.startDate} to {leave.endDate} ({leave.totalDays}{' '}
              {leave.totalDays === 1 ? 'day' : 'days'})
            </span>
          </p>
          <p className="rounded-xl bg-surface p-3 text-ink-primary">{leave.reason}</p>
        </div>

        <Textarea
          label="Review note (optional)"
          rows={2}
          placeholder="Add an approval or rejection note..."
          value={reviewNote}
          onChange={(e) => setReviewNote(e.target.value)}
        />

        <div className="flex flex-wrap justify-end gap-2.5 pt-1">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={submitting}
            onClick={() => onReview(leave._id, { status: 'rejected', reviewNote })}
          >
            <XCircle className="h-4 w-4" />
            Reject
          </Button>
          <Button
            disabled={submitting}
            onClick={() => onReview(leave._id, { status: 'approved', reviewNote })}
          >
            <CheckCircle2 className="h-4 w-4" />
            Approve
          </Button>
        </div>
      </div>
    </Modal>
  );
}
