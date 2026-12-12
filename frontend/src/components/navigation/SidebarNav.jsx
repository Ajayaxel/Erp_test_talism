import { NavLink } from 'react-router-dom';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  X,
} from 'lucide-react';
import { ADMIN_NAV_ITEMS, USER_NAV_ITEMS } from '../../config/navigation';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';

export function SidebarNav({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) {
  const { isSuperAdmin } = useAuth();
  const { unreadCount, unreadNotifications } = useSocket();
  const navItems = isSuperAdmin ? ADMIN_NAV_ITEMS : USER_NAV_ITEMS;

  const getBadgeValue = (badgeKey) => {
    if (badgeKey === 'unreadMessages') return unreadCount;
    if (badgeKey === 'unreadNotifications') return unreadNotifications;
    return 0;
  };

  const renderLinks = (isCollapsed = false, onNavigate) => (
    <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4">
      {!isCollapsed ? (
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          Main Menu
        </p>
      ) : null}
      {navItems.map(({ to, label, icon: Icon, badgeKey }) => {
        const badgeValue = getBadgeValue(badgeKey);
        return (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={onNavigate}
            title={isCollapsed ? label : undefined}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                isCollapsed ? 'justify-center' : ''
              } ${
                isActive
                  ? 'bg-brand text-surface shadow-xs'
                  : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-surface' : 'text-ink-muted'
                  }`}
                />
                {!isCollapsed ? (
                  <span className="flex-1 truncate">{label}</span>
                ) : null}
                {badgeValue > 0 ? (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                      isCollapsed ? 'absolute top-1.5 right-1.5' : ''
                    } ${
                      isActive
                        ? 'bg-surface text-brand'
                        : 'bg-brand text-surface'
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
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden h-full shrink-0 flex-col border-r border-subtle bg-surface transition-[width] duration-300 ease-in-out lg:flex ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-subtle px-4 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <NavLink to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-surface">
              <LayoutGrid className="h-4 w-4" />
            </div>
            {!collapsed ? (
              <div className="min-w-0">
                <span className="block truncate text-base font-bold tracking-tight text-ink-primary">
                  OpsCore
                </span>
                <span className="block truncate text-[11px] text-ink-muted">
                  {isSuperAdmin ? 'Super Admin' : 'User Portal'}
                </span>
              </div>
            ) : null}
          </NavLink>

          {!collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
              title="Collapse sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {renderLinks(collapsed)}

        <div className="border-t border-subtle p-3">
          {collapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="flex w-full items-center justify-center rounded-xl p-2 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
              title="Expand sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-surface-muted/60 px-3 py-2 text-xs text-ink-secondary">
              <Building2 className="h-4 w-4 shrink-0 text-ink-muted" />
              <span className="truncate">
                {isSuperAdmin ? 'Super Admin Portal' : 'User Workspace'}
              </span>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Over Sidebar */}
      <div
        className={`fixed inset-0 z-40 lg:hidden transition-opacity duration-300 ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div
          className="absolute inset-0 bg-ink-primary/40 backdrop-blur-[1px]"
          onClick={onCloseMobile}
        />
        <aside
          className={`relative flex h-full w-68 max-w-[80vw] flex-col border-r border-subtle bg-surface shadow-xl transition-transform duration-300 ease-out ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-subtle px-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-surface">
                <LayoutGrid className="h-4 w-4" />
              </div>
              <div>
                <span className="block text-base font-bold text-ink-primary">OpsCore</span>
                <span className="block text-[11px] text-ink-muted">
                  {isSuperAdmin ? 'Super Admin Portal' : 'User Workspace'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {renderLinks(false, onCloseMobile)}
        </aside>
      </div>
    </>
  );
}
