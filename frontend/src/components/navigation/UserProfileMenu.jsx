import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, KeyRound, LogOut, UserCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../utils/formatters';
import { Avatar } from '../ui';

export function UserProfileMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleLogout = async () => {
    setOpen(false);
    await logout();
    navigate('/login');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition hover:bg-surface-muted"
      >
        <Avatar user={user} size="lg" />
        <div className="hidden sm:block">
          <p className="text-xs font-semibold text-ink-primary">{user?.name}</p>
          <p className="text-[11px] text-ink-muted">{ROLE_LABELS[user?.role] || user?.role}</p>
        </div>
        <ChevronDown
          className={`h-3.5 w-3.5 text-ink-muted transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open ? (
        <div className="animate-view-enter absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-subtle bg-surface p-1.5 shadow-lg">
          <div className="border-b border-subtle px-3 py-2 sm:hidden">
            <p className="text-xs font-semibold text-ink-primary">{user?.name}</p>
            <p className="truncate text-[11px] text-ink-muted">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/profile');
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted hover:text-ink-primary"
          >
            <UserCircle2 className="h-3.5 w-3.5" />
            My Profile
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              navigate('/change-password');
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-muted hover:text-ink-primary"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Change Password
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-danger transition hover:bg-danger-bg"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      ) : null}
    </div>
  );
}
