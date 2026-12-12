import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { Button, Card, Input } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { authService } from '../../../services/authService';

export function ChangePasswordPage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match');
      return;
    }

    setSubmitting(true);
    try {
      const res = await authService.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      setUser(res.data?.user || res.data);
      toast.success('Password changed successfully');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[75vh] items-center justify-center px-4 py-8">
      <Card className="w-full max-w-md">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-lavender-strong">
            <KeyRound className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-ink-primary">Change Password</h1>
            <p className="text-xs text-ink-muted">
              {user?.mustChangePassword
                ? 'First-login security update required'
                : 'Update your account password'}
            </p>
          </div>
        </div>

        {user?.mustChangePassword ? (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-warning/25 bg-warning-bg p-3.5 text-xs text-warning">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              You signed in with a temporary password. Please set a new personal password (at least
              8 characters) to continue.
            </span>
          </div>
        ) : null}

        {error ? (
          <div className="mb-4 rounded-xl border border-danger/20 bg-danger-bg px-4 py-3 text-xs font-medium text-danger">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Current / Temporary Password"
            type="password"
            required
            value={form.currentPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
          />
          <Input
            label="New Password"
            type="password"
            required
            minLength={8}
            placeholder="Minimum 8 characters"
            value={form.newPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, newPassword: e.target.value }))}
          />
          <Input
            label="Confirm New Password"
            type="password"
            required
            minLength={8}
            value={form.confirmPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
          />

          <div className="flex items-center justify-between gap-3 pt-2">
            {user?.mustChangePassword ? (
              <Button variant="ghost" onClick={logout}>
                Sign out
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Updating...' : 'Update Password'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
