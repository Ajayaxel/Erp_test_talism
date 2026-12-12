import { useEffect, useState } from 'react';
import { Building2, Check, Copy, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Avatar, Badge, Button, Input, Modal, Select, Textarea } from '../../../components/ui';
import {
  formatDate,
  PRIORITY_LABELS,
  ROLE_LABELS,
  STATUS_LABELS,
} from '../../../utils/formatters';

export function UserFormModal({ open, onClose, onSubmit, initialUser = null, submitting = false }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    department: 'Operations',
    role: 'user',
    status: 'active',
  });

  useEffect(() => {
    if (initialUser) {
      setForm({
        name: initialUser.name || '',
        email: initialUser.email || '',
        department: initialUser.department || 'Operations',
        role: initialUser.role || 'user',
        status: initialUser.status || 'active',
      });
    } else {
      setForm({
        name: '',
        email: '',
        department: 'Operations',
        role: 'user',
        status: 'active',
      });
    }
  }, [initialUser, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialUser ? 'Edit user details' : 'Create new user'}
      subtitle={
        initialUser
          ? 'Update profile, department, role, or account status.'
          : 'A secure temporary password will be generated automatically.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Full name"
          required
          placeholder="e.g. Maria Weber"
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
        />
        <Input
          label="Email address"
          type="email"
          required
          placeholder="maria@company.com"
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Department"
            placeholder="Operations"
            value={form.department}
            onChange={(e) => setForm((prev) => ({ ...prev, department: e.target.value }))}
          />
          <Select
            label="Portal Role"
            value={form.role}
            onChange={(e) => setForm((prev) => ({ ...prev, role: e.target.value }))}
          >
            <option value="user">User</option>
            <option value="super_admin">Super Admin</option>
          </Select>
        </div>

        {initialUser ? (
          <Select
            label="Account Status"
            value={form.status}
            onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : initialUser ? 'Save changes' : 'Create user'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function CredentialsModal({ open, onClose, credentials }) {
  const [copied, setCopied] = useState(false);

  if (!credentials) return null;

  const copyText = `Portal Login Credentials\nName: ${credentials.user.name}\nEmail: ${credentials.user.email}\nTemporary Password: ${credentials.temporaryPassword}\nNote: You will be required to change this password on first login.`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Login credentials generated"
      subtitle="Share these credentials securely with the user."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-bg p-3.5 text-xs text-warning">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            This temporary password is shown <strong>only once</strong> and is not stored in plain
            text. The user will be required to change it on first login.
          </span>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-subtle bg-surface-muted/50 p-4 text-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">User</span>
            <span className="font-semibold text-ink-primary">{credentials.user.name}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Email</span>
            <span className="font-mono font-medium text-ink-primary">{credentials.user.email}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-ink-muted">Temporary Password</span>
            <span className="rounded-lg bg-accent-soft px-2.5 py-1 font-mono text-xs font-bold text-lavender-strong">
              {credentials.temporaryPassword}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2.5">
          <Button variant="secondary" onClick={handleCopy}>
            {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy credentials'}
          </Button>
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </Modal>
  );
}

export function UserDetailModal({ open, onClose, detail, loading }) {
  const user = detail?.user;
  const tasks = detail?.assignedTasks || [];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="User profile & assignments"
      subtitle="Account details and active workload"
      size="lg"
    >
      {loading ? (
        <p className="py-8 text-center text-xs text-ink-muted">Loading user details...</p>
      ) : user ? (
        <div className="space-y-5">
          {/* Profile header card */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-subtle bg-accent-banner px-4 py-3.5">
            <div className="flex items-center gap-3">
              <Avatar user={user} size="2xl" tone="brand" />
              <div>
                <h3 className="text-sm font-semibold text-ink-primary">{user.name}</h3>
                <p className="text-xs text-ink-secondary">{user.email}</p>
                {user.designation || user.phone ? (
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    {[user.designation, user.phone].filter(Boolean).join(' • ')}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge value={user.role} label={ROLE_LABELS[user.role] || user.role} />
              <Badge value={user.status} label={STATUS_LABELS[user.status] || user.status} />
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-subtle bg-surface-muted/40 p-4 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-ink-muted">Department</span>
                <p className="mt-0.5 font-medium text-ink-primary">{user.department || '—'}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-ink-muted">Member since</span>
                <p className="mt-0.5 font-medium text-ink-primary">{formatDate(user.createdAt)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <span className="text-ink-muted">Password Policy</span>
                <p className="mt-0.5 font-medium text-ink-primary">
                  {user.mustChangePassword ? 'Must change temporary password' : 'Personal password set'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-ink-primary">
                Assigned Tasks
              </h4>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand">
                {tasks.length}
              </span>
            </div>
            {tasks.length === 0 ? (
              <p className="rounded-xl border border-subtle p-4 text-center text-xs text-ink-muted">
                No tasks assigned to this user yet.
              </p>
            ) : (
              <div className="divide-y divide-subtle rounded-2xl border border-subtle">
                {tasks.map((task) => (
                  <div
                    key={task._id}
                    className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink-primary">{task.title}</p>
                      <p className="text-[11px] text-ink-muted">Due: {formatDate(task.dueDate)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge
                        value={task.priority}
                        label={PRIORITY_LABELS[task.priority] || task.priority}
                      />
                      <Badge
                        value={task.status}
                        label={STATUS_LABELS[task.status] || task.status}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export function BulkImportUsersModal({ open, onClose, onImport, importing = false, result = null }) {
  const [rawText, setRawText] = useState('');

  useEffect(() => {
    if (!open) setRawText('');
  }, [open]);

  const parseRows = (input) =>
    input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line, idx) => !(idx === 0 && /^name\s*,/i.test(line)))
      .map((line) => {
        const [name = '', email = '', department = 'Operations', role = 'user'] = line
          .split(',')
          .map((part) => part.trim());
        return {
          name,
          email,
          department: department || 'Operations',
          role: role === 'super_admin' ? 'super_admin' : 'user',
        };
      });

  const parsedCount = parseRows(rawText).length;

  const handleSubmit = (e) => {
    e.preventDefault();
    const rows = parseRows(rawText);
    if (rows.length === 0) return;
    onImport(rows);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Bulk user import (BullMQ)"
      subtitle="Paste CSV rows (Name, Email, Department, Role) to process accounts and welcome emails in background."
      size="lg"
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-success/25 bg-success-bg px-4 py-3 text-xs text-success">
            Imported <strong>{result.importedCount}</strong> of {result.total} row(s) (
            {result.skippedCount} skipped). Welcome emails queued automatically.
          </div>

          {(result.createdUsers || []).length > 0 ? (
            <div className="max-h-48 space-y-2 overflow-y-auto rounded-2xl border border-subtle p-3 text-xs">
              {result.createdUsers.map((u) => (
                <div
                  key={u._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-muted/50 px-3 py-2"
                >
                  <div>
                    <span className="font-semibold text-ink-primary">{u.name}</span>
                    <span className="ml-2 text-ink-muted">{u.email}</span>
                  </div>
                  <code className="rounded bg-surface px-2 py-0.5 font-mono text-ink-primary">
                    {u.temporaryPassword}
                  </code>
                </div>
              ))}
            </div>
          ) : null}

          {(result.errors || []).length > 0 ? (
            <div className="max-h-32 space-y-1 overflow-y-auto rounded-xl border border-danger/20 bg-danger-bg p-3 text-xs text-danger">
              {result.errors.map((err, i) => (
                <p key={i}>
                  Row {err.row} ({err.email}): {err.reason}
                </p>
              ))}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Textarea
            label={`CSV entries (${parsedCount} detected)`}
            rows={6}
            placeholder={'Name, Email, Department, Role\nJane Doe, jane@company.com, Engineering, user\nMark Lee, mark@company.com, Finance, user'}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            required
          />

          <div className="flex justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={importing}>
              Cancel
            </Button>
            <Button type="submit" disabled={importing || parsedCount === 0}>
              {importing ? 'Processing queue...' : `Import ${parsedCount || ''} user(s)`}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
