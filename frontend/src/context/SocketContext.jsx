import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import { env } from '../config/env';
import { getAccessToken, refreshSession } from '../services/api';
import { messageService } from '../services/messageService';
import { notificationService } from '../services/notificationService';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const SocketContext = createContext(null);

const resolveSocketUrl = () => {
  if (env.apiBaseUrl.startsWith('http')) {
    return new URL(env.apiBaseUrl).origin;
  }
  return window.location.origin;
};

export function SocketProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState(() => new Set());
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const activePeerRef = useRef(null);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const res = await messageService.getUnreadCount();
      setUnreadCount(res.data?.unreadCount ?? 0);
    } catch {
      // Ignore background fetch error
    }
  }, []);

  const refreshUnreadNotifications = useCallback(async () => {
    try {
      const res = await notificationService.getUnreadCount();
      setUnreadNotifications(res.data?.unreadCount ?? 0);
    } catch {
      // Ignore background fetch error
    }
  }, []);

  const setActivePeerId = useCallback((peerId) => {
    activePeerRef.current = peerId ? String(peerId) : null;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?._id || user.mustChangePassword) {
      setSocket(null);
      setConnected(false);
      setOnlineUserIds(new Set());
      setUnreadCount(0);
      setUnreadNotifications(0);
      return undefined;
    }

    refreshUnreadCount();
    refreshUnreadNotifications();

    const socketInstance = io(resolveSocketUrl(), {
      auth: { token: getAccessToken() },
      withCredentials: true,
      reconnectionAttempts: 5,
    });

    socketInstance.on('connect', () => {
      setConnected(true);
    });

    socketInstance.on('disconnect', () => {
      setConnected(false);
    });

    socketInstance.on('connect_error', async (err) => {
      setConnected(false);
      if (err?.message === 'Token expired' || err?.message === 'Unauthorized') {
        try {
          const refreshed = await refreshSession();
          const nextToken = refreshed?.accessToken || refreshed?.token;
          if (nextToken) {
            socketInstance.auth = { token: nextToken };
            socketInstance.connect();
          }
        } catch {
          // Handled by AuthContext
        }
      }
    });

    socketInstance.on('presence:update', (ids = []) => {
      setOnlineUserIds(new Set(ids.map(String)));
    });

    socketInstance.on('message:new', (msg) => {
      const senderId = String(msg?.sender?._id || msg?.sender || '');
      const isIncoming = senderId && senderId !== String(user._id);
      if (!isIncoming) return;

      const isViewingSender =
        window.location.pathname === '/messages' && activePeerRef.current === senderId;

      if (!isViewingSender) {
        setUnreadCount((prev) => prev + 1);
        toast.info(`New message from ${msg?.sender?.name || 'Teammate'}`);
      }
    });

    socketInstance.on('notification:new', (notif) => {
      const senderId = String(notif?.sender?._id || notif?.sender || '');
      const isViewingSenderChat =
        notif?.type === 'new_message' &&
        window.location.pathname === '/messages' &&
        activePeerRef.current === senderId;

      if (isViewingSenderChat) {
        return;
      }

      setUnreadNotifications((prev) => prev + 1);
      if (notif?.type !== 'new_message' && notif?.title) {
        toast.info(`${notif.title}: ${notif.message || ''}`);
      }
    });

    socketInstance.on('notification:sync', () => {
      refreshUnreadNotifications();
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      setSocket(null);
      setConnected(false);
    };
  }, [
    isAuthenticated,
    refreshUnreadCount,
    refreshUnreadNotifications,
    toast,
    user?._id,
    user?.mustChangePassword,
  ]);

  const value = useMemo(
    () => ({
      socket,
      connected,
      onlineUserIds,
      unreadCount,
      setUnreadCount,
      refreshUnreadCount,
      unreadNotifications,
      setUnreadNotifications,
      refreshUnreadNotifications,
      setActivePeerId,
    }),
    [
      connected,
      onlineUserIds,
      refreshUnreadCount,
      refreshUnreadNotifications,
      setActivePeerId,
      socket,
      unreadCount,
      unreadNotifications,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
