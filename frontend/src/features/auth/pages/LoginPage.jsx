import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutGrid, Lock, Mail } from 'lucide-react';
import { Button, Input } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const loggedInUser = await login(form);
      toast.success(`Welcome back, ${loggedInUser.name}`);
      if (loggedInUser.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-subtle bg-surface p-8 shadow-sm">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-surface">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink-primary">OpsCore ERP</h1>
            <p className="text-xs text-ink-muted">Sign in to your operations portal</p>
          </div>
        </div>

        {error ? (
          <div className="mb-5 rounded-xl border border-danger/20 bg-danger-bg px-4 py-3 text-xs font-medium text-danger">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <Input
              label="Email address"
              type="email"
              required
              autoComplete="email"
              placeholder="you@company.com"
              value={form.email}
              onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              className="pl-10"
            />
            <Mail className="pointer-events-none absolute top-[34px] left-3.5 h-4 w-4 text-ink-muted" />
          </div>

          <div className="relative">
            <Input
              label="Password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
              className="pl-10"
            />
            <Lock className="pointer-events-none absolute top-[34px] left-3.5 h-4 w-4 text-ink-muted" />
          </div>

          <Button type="submit" className="mt-2 w-full" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
}
