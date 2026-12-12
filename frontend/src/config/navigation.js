import {
  BarChart3,
  Bell,
  CalendarDays,
  CheckSquare,
  Clock,
  History,
  LayoutGrid,
  MessageSquare,
  Phone,
  Settings,
  UserCircle2,
  Users,
  Video,
} from 'lucide-react';

export const ADMIN_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/users', label: 'User Management', icon: Users },
  { to: '/tasks', label: 'Task Management', icon: CheckSquare },
  { to: '/attendance', label: 'Attendance & Leave', icon: Clock },
  { to: '/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'unreadMessages' },
  { to: '/calls', label: 'Calls', icon: Phone },
  { to: '/meetings', label: 'Meetings', icon: Video },
  { to: '/notifications', label: 'Notifications', icon: Bell, badgeKey: 'unreadNotifications' },
  { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { to: '/activity-logs', label: 'Activity Logs', icon: History },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const USER_NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid },
  { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'My Calendar', icon: CalendarDays },
  { to: '/attendance', label: 'Attendance & Leave', icon: Clock },
  { to: '/messages', label: 'Messages', icon: MessageSquare, badgeKey: 'unreadMessages' },
  { to: '/calls', label: 'Calls', icon: Phone },
  { to: '/meetings', label: 'Meetings', icon: Video },
  { to: '/notifications', label: 'Notifications', icon: Bell, badgeKey: 'unreadNotifications' },
  { to: '/profile', label: 'My Profile', icon: UserCircle2 },
];

export const NAV_LAYOUT_MODES = {
  TOPNAV: 'topnav',
  SIDEBAR: 'sidebar',
};
