import { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Plus } from 'lucide-react';
import { LayoutModeToggle } from '../components/navigation/LayoutModeToggle';
import { SidebarNav } from '../components/navigation/SidebarNav';
import { TopNav } from '../components/navigation/TopNav';
import { UserProfileMenu } from '../components/navigation/UserProfileMenu';
import { Button } from '../components/ui';
import { NAV_LAYOUT_MODES } from '../config/navigation';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const LAYOUT_STORAGE_KEY = 'erp_nav_layout';

export function AppLayout() {
  const { isSuperAdmin } = useAuth();
  const { unreadNotifications } = useSocket();
  const navigate = useNavigate();
  const location = useLocation();

  const [layoutMode, setLayoutMode] = useState(
    () => localStorage.getItem(LAYOUT_STORAGE_KEY) || NAV_LAYOUT_MODES.TOPNAV
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const handleLayoutChange = (nextMode) => {
    setLayoutMode(nextMode);
    localStorage.setItem(LAYOUT_STORAGE_KEY, nextMode);
    setMobileSidebarOpen(false);
  };

  if (layoutMode === NAV_LAYOUT_MODES.SIDEBAR) {
    return (
      <div className="flex h-screen overflow-hidden bg-canvas">
        <SidebarNav
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-subtle bg-surface px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-subtle text-ink-secondary lg:hidden"
                aria-label="Open sidebar"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-ink-primary">
                {isSuperAdmin ? 'Super Admin Portal' : 'User Workspace'}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <LayoutModeToggle mode={layoutMode} onChange={handleLayoutChange} />

              {isSuperAdmin && location.pathname !== '/tasks' ? (
                <Button
                  size="sm"
                  className="hidden sm:inline-flex"
                  onClick={() => navigate('/tasks?create=1')}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Create task
                </Button>
              ) : null}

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
            </div>
          </header>

          <main
            key={layoutMode}
            className="animate-view-enter w-full flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8"
          >
            <Outlet />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-canvas">
      <TopNav layoutMode={layoutMode} onLayoutChange={handleLayoutChange} />
      <main
        key={layoutMode}
        className="animate-view-enter w-full flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8"
      >
        <Outlet />
      </main>
    </div>
  );
}
