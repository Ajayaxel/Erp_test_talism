import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  MessageSquarePlus,
  Paperclip,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Input,
  Modal,
  MultiSelectDropdown,
  Select,
  Textarea,
} from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { taskService } from '../../../services/taskService';
import {
  formatDate,
  formatFileSize,
  PRIORITY_LABELS,
  resolveAssetUrl,
  REVIEW_STATUS_LABELS,
  STATUS_LABELS,
  toDateInputValue,
} from '../../../utils/formatters';

export function TaskFormModal({
  open,
  onClose,
  onSubmit,
  users = [],
  initialTask = null,
  submitting = false,
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    assignedTo: [],
    priority: 'medium',
    status: 'assigned',
    startDate: '',
    dueDate: '',
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    setFormError('');
    if (initialTask) {
      setForm({
        title: initialTask.title || '',
        description: initialTask.description || '',
        assignedTo: (initialTask.assignedTo || []).map((u) => u._id || u),
        priority: initialTask.priority || 'medium',
        status: initialTask.status || 'assigned',
        startDate: toDateInputValue(initialTask.startDate),
        dueDate: toDateInputValue(initialTask.dueDate),
      });
    } else {
      setForm({
        title: '',
        description: '',
        assignedTo: [],
        priority: 'medium',
        status: 'assigned',
        startDate: '',
        dueDate: '',
      });
    }
  }, [initialTask, open]);

  const assignableUsers = users.filter((u) => u.role === 'user');
  const assigneeOptions = assignableUsers.map((u) => ({
    value: u._id,
    label: u.name,
    sublabel: u.department ? `${u.department} • ${u.email}` : u.email,
    avatarUrl: u.avatarUrl,
  }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (form.assignedTo.length === 0) {
      setFormError('Please select at least one assigned user.');
      return;
    }
    setFormError('');
    onSubmit({
      ...form,
      startDate: form.startDate || null,
      dueDate: form.dueDate || null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTask ? 'Edit & reassign task' : 'Create new task'}
      subtitle="Assign work to one or multiple team members with clear deadlines."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {formError ? (
          <div className="rounded-xl border border-danger/20 bg-danger-bg px-3.5 py-2.5 text-xs font-medium text-danger">
            {formError}
          </div>
        ) : null}

        <Input
          label="Task title"
          required
          placeholder="e.g. Monthly inventory reconciliation"
          value={form.title}
          onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
        />

        <Textarea
          label="Description"
          rows={3}
          placeholder="Outline deliverables, scope, or references..."
          value={form.description}
          onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Priority"
            value={form.priority}
            onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
          >
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="urgent">Urgent</option>
          </Select>

          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Start date"
            type="date"
            value={form.startDate}
            onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))}
          />
          <Input
            label="Due date"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
          />
        </div>

        <MultiSelectDropdown
          label={`Assign to (${form.assignedTo.length} selected)`}
          placeholder="Select users..."
          options={assigneeOptions}
          value={form.assignedTo}
          onChange={(nextAssigned) => setForm((prev) => ({ ...prev, assignedTo: nextAssigned }))}
          emptyMessage="No active users found. Create a user first."
        />

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : initialTask ? 'Save task' : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function TaskDetailModal({
  open,
  onClose,
  task,
  onStatusChange,
  onAddComment,
  onTaskUpdated,
  updatingStatus = false,
}) {
  const { user, isSuperAdmin } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [progressDraft, setProgressDraft] = useState(0);
  const [savingProgress, setSavingProgress] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setProgressDraft(
      task?.status === 'completed' && !task?.progress ? 100 : (task?.progress ?? 0)
    );
    setRejectMode(false);
    setRejectionReason('');
  }, [task?._id, task?.progress, task?.status, task?.reviewStatus]);

  if (!task) return null;

  const isLockedCancelled = !isSuperAdmin && task.status === 'cancelled';
  const effectiveReviewStatus =
    task.reviewStatus && task.reviewStatus !== 'none'
      ? task.reviewStatus
      : task.status === 'completed'
        ? 'pending_review'
        : 'none';
  const canAdminReview =
    isSuperAdmin && task.status === 'completed' && effectiveReviewStatus !== 'approved';
  const isOverdue =
    task.dueDate &&
    new Date(task.dueDate) < new Date() &&
    (task.status === 'assigned' || task.status === 'in_progress');

  const handleReviewSubmit = async (decision) => {
    if (decision === 'rejected' && rejectionReason.trim().length < 5) {
      toast.error('Please enter a rejection reason (at least 5 characters)');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await taskService.reviewWork(task._id, {
        decision,
        ...(decision === 'rejected' ? { rejectionReason: rejectionReason.trim() } : {}),
      });
      toast.success(
        res.message || (decision === 'approved' ? 'Work accepted' : 'Work rejected with reason')
      );
      setRejectMode(false);
      setRejectionReason('');
      onTaskUpdated?.(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleProgressSave = async (nextValue = progressDraft) => {
    setSavingProgress(true);
    try {
      const res = await taskService.updateProgress(task._id, nextValue);
      toast.success(res.message || `Progress updated to ${nextValue}%`);
      onTaskUpdated?.(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProgress(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingFile(true);
    try {
      const res = await taskService.uploadAttachment(task._id, file);
      toast.success(res.message || 'Attachment uploaded');
      onTaskUpdated?.(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleRemoveAttachment = async (attachmentId) => {
    try {
      const res = await taskService.removeAttachment(task._id, attachmentId);
      toast.success(res.message || 'Attachment removed');
      onTaskUpdated?.(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      await onAddComment(task._id, commentText.trim());
      setCommentText('');
    } finally {
      setPostingComment(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task.title}
      subtitle={`Created ${formatDate(task.createdAt)} • Assigned by ${
        task.assignedBy?.name || 'Admin'
      }`}
      size="lg"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              value={task.priority}
              label={`Priority: ${PRIORITY_LABELS[task.priority] || task.priority}`}
            />
            <Badge value={task.status} label={STATUS_LABELS[task.status] || task.status} />
            {effectiveReviewStatus !== 'none' ? (
              <Badge
                value={effectiveReviewStatus}
                label={REVIEW_STATUS_LABELS[effectiveReviewStatus] || effectiveReviewStatus}
              />
            ) : null}
            {isOverdue ? <Badge tone="danger" label="Overdue" /> : null}
          </div>

          {!isLockedCancelled ? (
            <div className="flex items-center gap-2">
              <select
                value={task.status}
                disabled={updatingStatus}
                onChange={(e) => onStatusChange(task._id, e.target.value)}
                className="h-8 rounded-lg border border-subtle bg-surface px-2.5 text-xs font-medium text-ink-primary focus:border-brand focus:outline-none"
              >
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                {isSuperAdmin ? <option value="cancelled">Cancelled</option> : null}
              </select>

              {task.status !== 'completed' ? (
                <Button
                  size="sm"
                  variant="soft"
                  disabled={updatingStatus}
                  onClick={() => onStatusChange(task._id, 'completed')}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {effectiveReviewStatus === 'rejected' ? 'Resubmit work' : 'Mark completed'}
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* Review Status / Rejection Feedback / Admin Accept & Reject Controls */}
        {effectiveReviewStatus === 'rejected' ? (
          <div className="rounded-2xl border border-danger/30 bg-danger-bg px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-danger">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Work Rejected — Rework Required</span>
              </div>
              {task.reviewedBy ? (
                <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                  <Avatar user={task.reviewedBy} size="xs" />
                  <span>{task.reviewedBy.name}</span>
                  {task.reviewedAt ? <span>• {formatDate(task.reviewedAt)}</span> : null}
                </div>
              ) : null}
            </div>
            <p className="mt-2 whitespace-pre-wrap rounded-xl border border-danger/20 bg-surface px-3 py-2 text-xs text-ink-primary">
              {task.rejectionReason || 'Revision requested by reviewer.'}
            </p>
            {!isSuperAdmin ? (
              <p className="mt-2 text-[11px] text-ink-secondary">
                Update your deliverables or attachments and click <strong>Resubmit work</strong> when ready.
              </p>
            ) : null}
          </div>
        ) : null}

        {effectiveReviewStatus === 'approved' ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-success/30 bg-success-bg px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Submitted work accepted by Admin</span>
            </div>
            {task.reviewedBy ? (
              <div className="flex items-center gap-1.5 text-[11px] text-ink-secondary">
                <Avatar user={task.reviewedBy} size="xs" />
                <span>{task.reviewedBy.name}</span>
                {task.reviewedAt ? <span>• {formatDate(task.reviewedAt)}</span> : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {!isSuperAdmin && effectiveReviewStatus === 'pending_review' ? (
          <div className="flex items-center gap-2 rounded-2xl border border-info/30 bg-info-bg px-4 py-3 text-xs font-medium text-info">
            <Clock className="h-4 w-4 shrink-0" />
            <span>Your work has been submitted and is waiting for Super Admin review.</span>
          </div>
        ) : null}

        {canAdminReview ? (
          <div className="space-y-3 rounded-2xl border border-brand/25 bg-brand-soft/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink-primary">Work submission review</p>
                <p className="text-[11px] text-ink-secondary">
                  Review submitted progress and attachments, then accept or send back with a reason.
                </p>
              </div>
              {!rejectMode ? (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    disabled={submittingReview}
                    onClick={() => handleReviewSubmit('approved')}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {submittingReview ? 'Accepting...' : 'Accept work'}
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={submittingReview}
                    onClick={() => setRejectMode(true)}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                </div>
              ) : null}
            </div>

            {rejectMode ? (
              <div className="space-y-2.5 rounded-xl border border-danger/25 bg-surface p-3">
                <Textarea
                  label="Rejection reason (sent to employee)"
                  rows={3}
                  placeholder="Explain what needs to be fixed or improved before resubmission..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                />
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={submittingReview}
                    onClick={() => {
                      setRejectMode(false);
                      setRejectionReason('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={submittingReview || rejectionReason.trim().length < 5}
                    onClick={() => handleReviewSubmit('rejected')}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {submittingReview ? 'Rejecting...' : 'Send rejection'}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="rounded-2xl border border-subtle bg-surface-muted/40 p-4">
          <p className="text-xs font-medium text-ink-secondary">Description</p>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-ink-primary">
            {task.description || 'No description provided.'}
          </p>
        </div>

        {/* Progress bar & percentage */}
        <div className="rounded-2xl border border-subtle bg-accent-banner p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-primary">
              Completion progress ({progressDraft}%)
            </span>
            {!isLockedCancelled ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {[0, 25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    disabled={savingProgress}
                    onClick={() => {
                      setProgressDraft(pct);
                      handleProgressSave(pct);
                    }}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      progressDraft === pct
                        ? 'bg-brand text-surface'
                        : 'bg-surface text-ink-secondary hover:text-ink-primary'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              disabled={isLockedCancelled || savingProgress}
              value={progressDraft}
              onChange={(e) => setProgressDraft(Number(e.target.value))}
              className="h-2 flex-1 cursor-pointer accent-brand"
            />
            {!isLockedCancelled && progressDraft !== (task.progress ?? 0) ? (
              <Button size="sm" disabled={savingProgress} onClick={() => handleProgressSave()}>
                {savingProgress ? 'Saving...' : 'Save'}
              </Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 rounded-2xl border border-subtle p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <span className="text-ink-muted">Start date</span>
            <p className="mt-1 flex items-center gap-1.5 font-medium text-ink-primary">
              <Calendar className="h-3.5 w-3.5 text-ink-muted" />
              {formatDate(task.startDate)}
            </p>
          </div>
          <div>
            <span className="text-ink-muted">Deadline</span>
            <p
              className={`mt-1 flex items-center gap-1.5 font-medium ${
                isOverdue ? 'text-danger' : 'text-ink-primary'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(task.dueDate)}
            </p>
          </div>
          <div>
            <span className="text-ink-muted">Assigned by</span>
            <div className="mt-1 flex items-center gap-2 font-medium text-ink-primary">
              <Avatar user={task.assignedBy} size="sm" />
              <span>{task.assignedBy?.name || 'Admin'}</span>
            </div>
            {task.assignedBy?.email ? (
              <p className="mt-0.5 truncate text-[11px] text-ink-muted">{task.assignedBy.email}</p>
            ) : null}
          </div>
          <div>
            <span className="text-ink-muted">Assignees</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {(task.assignedTo || []).map((u) => (
                <span
                  key={u._id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft py-0.5 pr-2 pl-1 text-[11px] font-medium text-lavender-strong"
                >
                  <Avatar user={u} size="xs" />
                  <span>{u.name}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Attachments */}
        <div className="space-y-2.5 border-t border-subtle pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
              <Paperclip className="h-4 w-4 text-brand" />
              <span>Attachments ({task.attachments?.length || 0})</span>
            </div>

            {!isLockedCancelled ? (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.csv,.doc,.docx,.xls,.xlsx"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={uploadingFile}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip className="h-3.5 w-3.5" />
                  {uploadingFile ? 'Uploading...' : 'Upload file'}
                </Button>
              </>
            ) : null}
          </div>

          {(task.attachments || []).length === 0 ? (
            <p className="text-xs text-ink-muted">No attachments uploaded yet.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {task.attachments.map((att) => {
                const canDelete =
                  isSuperAdmin || String(att.uploadedBy?._id || att.uploadedBy) === String(user?._id);
                return (
                  <div
                    key={att._id}
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-subtle bg-surface-muted/40 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink-primary">
                          {att.originalName}
                        </p>
                        <p className="text-[10px] text-ink-muted">
                          {formatFileSize(att.size)} • {att.uploadedBy?.name || 'User'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={resolveAssetUrl(att.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface hover:text-brand"
                        title="Open / download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      {canDelete ? (
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att._id)}
                          className="rounded-lg p-1.5 text-ink-muted transition hover:bg-danger-bg hover:text-danger"
                          title="Remove attachment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Progress updates / comments */}
        <div className="space-y-3 border-t border-subtle pt-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
            <MessageSquarePlus className="h-4 w-4 text-lavender-strong" />
            <span>Progress updates ({task.comments?.length || 0})</span>
          </div>

          <div className="max-h-48 space-y-2.5 overflow-y-auto">
            {(task.comments || []).length === 0 ? (
              <p className="text-xs text-ink-muted">No progress updates yet.</p>
            ) : (
              task.comments.map((comment) => (
                <div
                  key={comment._id}
                  className="rounded-xl border border-subtle bg-surface-muted/40 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <Avatar user={comment.author} size="sm" />
                      <span className="font-semibold text-ink-primary">
                        {comment.author?.name || 'User'}
                      </span>
                    </div>
                    <span className="text-ink-muted">{formatDate(comment.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-xs text-ink-secondary">{comment.text}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleCommentSubmit} className="flex gap-2">
            <input
              type="text"
              placeholder="Write a progress update or note..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-subtle bg-surface px-3.5 text-xs text-ink-primary placeholder:text-ink-muted focus:border-lavender focus:outline-none"
            />
            <Button type="submit" size="md" disabled={postingComment || !commentText.trim()}>
              <Send className="h-3.5 w-3.5" />
              Post
            </Button>
          </form>
        </div>
      </div>
    </Modal>
  );
}
