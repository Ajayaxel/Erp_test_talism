import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Building2, CheckSquare, LayoutGrid, Menu, Plus, X } from 'lucide-react';
import { ADMIN_NAV_ITEMS, USER_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { Button } from '../ui';
import { LayoutModeToggle } from './LayoutModeToggle';
import { UserProfileMenu } from './UserProfileMenu';

export function TopNav({ layoutMode, onLayoutChange }) {
  const { isSuperAdmin } = useAuth();
  const { unreadCount, unreadNotifications } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = isSuperAdmin ? ADMIN_NAV_ITEMS : USER_NAV_ITEMS;
  const isOnTasksPage = location.pathname === '/tasks';

  const getBadgeValue = (badgeKey) => {
    if (badgeKey === 'unreadMessages') return unreadCount;
    if (badgeKey === 'unreadNotifications') return unreadNotifications;
    return 0;
  };

  return (
    <header className="sticky top-0 z-30 border-b border-subtle bg-surface transition-all duration-300">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        {/* Top bar */}
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4">
            <NavLink to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-surface">
                <LayoutGrid className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold tracking-tight text-ink-primary">OpsCore</span>
            </NavLink>

            <div className="hidden h-5 w-px bg-subtle sm:block" />

            <div className="hidden items-center gap-2 rounded-xl px-2 py-1 text-xs font-medium text-ink-secondary sm:flex">
              <Building2 className="h-4 w-4 text-ink-muted" />
              <span>{isSuperAdmin ? 'Super Admin Portal' : 'User Workspace'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden md:block">
              <LayoutModeToggle mode={layoutMode} onChange={onLayoutChange} />
            </div>

            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-subtle bg-surface text-ink-secondary transition hover:bg-surface-muted"
              title="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifications > 0 ? (
                <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-surface">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              ) : null}
            </button>

            <UserProfileMenu />

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-subtle text-ink-secondary md:hidden"
              aria-label="Toggle mobile menu"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Sub-navigation bar */}
        <div className="hidden h-13 items-center justify-between gap-4 overflow-x-auto border-t border-subtle md:flex">
          <nav className="flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, badgeKey }) => {
              const badgeValue = getBadgeValue(badgeKey);
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-brand text-surface shadow-xs'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        className={`h-4 w-4 ${isActive ? 'text-surface' : 'text-ink-muted'}`}
                      />
                      <span>{label}</span>
                      {badgeValue > 0 ? (
                        <span
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                            isActive ? 'bg-surface text-brand' : 'bg-brand text-surface'
                          }`}
                        >
                          {badgeValue > 99 ? '99+' : badgeValue}
                        </span>
                      ) : null}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {isSuperAdmin && !isOnTasksPage ? (
            <Button size="sm" onClick={() => navigate('/tasks?create=1')}>
              <Plus className="h-3.5 w-3.5" />
              Create task
            </Button>
          ) : !isSuperAdmin && location.pathname !== '/my-tasks' ? (
            <Button size="sm" onClick={() => navigate('/my-tasks')}>
              <CheckSquare className="h-3.5 w-3.5" />
              My tasks
            </Button>
          ) : null}
        </div>

        {/* Mobile drawer */}
        <div
          className={`overflow-hidden transition-all duration-300 ease-in-out md:hidden ${
            mobileOpen ? 'max-h-96 border-t border-subtle py-3 opacity-100' : 'max-h-0 opacity-0'
          }`}
        >
          <div className="space-y-1.5">
            {navItems.map(({ to, label, icon: Icon, badgeKey }) => {
              const badgeValue = getBadgeValue(badgeKey);
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-brand text-surface shadow-xs'
                        : 'text-ink-secondary hover:bg-surface-muted'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {label}
                  </span>
                  {badgeValue > 0 ? (
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                      {badgeValue}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-subtle pt-3">
            <span className="text-xs font-medium text-ink-muted">Navigation layout</span>
            <LayoutModeToggle mode={layoutMode} onChange={onLayoutChange} />
          </div>
        </div>
      </div>
    </header>
  );
}
