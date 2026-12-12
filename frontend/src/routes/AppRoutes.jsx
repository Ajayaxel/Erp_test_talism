import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { ActivityLogsPage } from '../features/activityLogs/pages/ActivityLogsPage';
import { AdminAttendancePage } from '../features/attendance/pages/AdminAttendancePage';
import { UserAttendancePage } from '../features/attendance/pages/UserAttendancePage';
import { ChangePasswordPage } from '../features/auth/pages/ChangePasswordPage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { MyCalendarPage } from '../features/calendar/pages/MyCalendarPage';
import { CallHistoryPage, MissedCallsPage } from '../features/calls';
import { AdminDashboardPage } from '../features/dashboard/pages/AdminDashboardPage';
import { UserDashboardPage } from '../features/dashboard/pages/UserDashboardPage';
import { MeetingDetailsPage, MeetingsPage } from '../features/meetings';
import { MessagesPage } from '../features/messages/pages/MessagesPage';
import { NotificationsPage } from '../features/notifications/pages/NotificationsPage';
import { MyProfilePage } from '../features/profile/pages/MyProfilePage';
import { ReportsPage } from '../features/reports/pages/ReportsPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';
import { MyTasksPage } from '../features/tasks/pages/MyTasksPage';
import { TasksPage } from '../features/tasks/pages/TasksPage';
import { UsersPage } from '../features/users/pages/UsersPage';
import { AppLayout } from '../layouts/AppLayout';

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md space-y-3">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

function ProtectedRoute({ allowMustChange = false }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) return <AuthLoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (user?.mustChangePassword && !allowMustChange) {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}

function AdminOnlyRoute() {
  const { isSuperAdmin } = useAuth();
  if (!isSuperAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}

function PublicOnlyRoute() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (isAuthenticated) {
    return <Navigate to={user?.mustChangePassword ? '/change-password' : '/'} replace />;
  }
  return <Outlet />;
}

function HomeDashboard() {
  const { isSuperAdmin } = useAuth();
  return isSuperAdmin ? <AdminDashboardPage /> : <UserDashboardPage />;
}

function AttendancePortal() {
  const { isSuperAdmin } = useAuth();
  return isSuperAdmin ? <AdminAttendancePage /> : <UserAttendancePage />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute allowMustChange />}>
        <Route path="/change-password" element={<ChangePasswordPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomeDashboard />} />
          <Route path="/my-tasks" element={<MyTasksPage />} />
          <Route path="/calendar" element={<MyCalendarPage />} />
          <Route path="/attendance" element={<AttendancePortal />} />
          <Route path="/messages" element={<MessagesPage />} />
          <Route path="/calls" element={<CallHistoryPage defaultTab="directory" />} />
          <Route path="/calls/history" element={<CallHistoryPage defaultTab="history" />} />
          <Route path="/calls/missed" element={<MissedCallsPage />} />
          <Route path="/meetings" element={<MeetingsPage />} />
          <Route path="/meetings/:meetingId" element={<MeetingDetailsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<MyProfilePage />} />

          <Route element={<AdminOnlyRoute />}>
            <Route path="/users" element={<UsersPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/activity-logs" element={<ActivityLogsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
