import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckSquare,
  Clock,
  Eye,
  EyeOff,
  LayoutGrid,
  Lock,
  Mail,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { Button, Input } from '../../../components/ui';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';

const PLATFORM_HIGHLIGHTS = [
  {
    icon: CheckSquare,
    title: 'Tasks & Approvals',
    desc: 'Track deliverables, deadlines, and work reviews.',
  },
  {
    icon: Video,
    title: 'Calls & Meetings',
    desc: 'Encrypted LiveKit HD audio, video, and screen share.',
  },
  {
    icon: Clock,
    title: 'Attendance & Leave',
    desc: 'Daily check-ins, reports, and leave workflows.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-Based Security',
    desc: 'Dedicated portals for Super Admin and employees.',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-canvas px-4 py-8 sm:px-6 lg:px-8">
      {/* Subtle decorative ambient background accents */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-brand-soft opacity-70 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 -bottom-32 h-96 w-96 rounded-full bg-accent-banner opacity-80 blur-3xl" />

      <div className="animate-view-enter relative z-10 grid w-full max-w-5xl overflow-hidden rounded-3xl border border-subtle bg-surface shadow-xl lg:grid-cols-12">
        {/* Left Brand Showcase Panel */}
        <div className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-surface lg:col-span-6 lg:flex">
          <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-surface/10" />
          <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-surface/10" />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-3 rounded-2xl border border-surface/20 bg-surface/10 px-3.5 py-2 backdrop-blur-xs">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-brand shadow-xs">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight text-surface">OpsCore ERP</p>
                <p className="text-[11px] text-surface/80">Enterprise Operations Suite</p>
              </div>
            </div>

            <h2 className="mt-8 text-3xl leading-tight font-bold tracking-tight text-surface">
              Manage operations, teams, and live collaboration in one place.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-surface/85">
              Sign in with your organization account to access your role-specific dashboard, task workflows, attendance tracking, and real-time calls.
            </p>
          </div>

          <div className="relative z-10 mt-8 grid grid-cols-2 gap-3">
            {PLATFORM_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-surface/15 bg-surface/10 p-3.5 backdrop-blur-xs"
                >
                  <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-surface/15 text-surface">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs font-semibold text-surface">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-surface/75">{item.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="relative z-10 mt-8 flex items-center justify-between border-t border-surface/15 pt-4 text-[11px] text-surface/80">
            <span>JWT &amp; HttpOnly Refresh Protected</span>
            <span>OpsCore v2.0</span>
          </div>
        </div>

        {/* Right Sign-in Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:p-12">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-surface shadow-xs">
              <LayoutGrid className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-ink-primary">OpsCore ERP</h1>
              <p className="text-xs text-ink-muted">Enterprise Operations Suite</p>
            </div>
          </div>

          <div className="mb-7">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure Portal Sign In
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              Welcome back
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Enter your work email and password to open your portal.
            </p>
          </div>

          {error ? (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-bg px-4 py-3 text-xs font-medium text-danger">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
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
                className="h-11 rounded-xl pl-10"
              />
              <Mail className="pointer-events-none absolute top-[38px] left-3.5 h-4 w-4 text-ink-muted" />
            </div>

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={form.password}
                onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                className="h-11 rounded-xl pr-10 pl-10"
              />
              <Lock className="pointer-events-none absolute top-[38px] left-3.5 h-4 w-4 text-ink-muted" />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-[34px] right-2.5 flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <Button type="submit" className="mt-3 h-11 w-full text-sm font-semibold" disabled={submitting}>
              <span>{submitting ? 'Signing in...' : 'Sign in to workspace'}</span>
              {!submitting ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </form>

          <p className="mt-7 border-t border-subtle pt-5 text-center text-xs text-ink-muted">
            First time signing in? You will be prompted to update your temporary password automatically.
          </p>
        </div>
      </div>
    </div>
  );
}
