import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getAccessToken, setAccessToken, setUnauthorizedHandler } from '../services/api';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

// Module-level promise ensures React StrictMode double-mount triggers only one refresh call.
let initialRestorePromise = null;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    const restoreSession = async () => {
      try {
        if (!initialRestorePromise) {
          initialRestorePromise = authService.refresh().finally(() => {
            initialRestorePromise = null;
          });
        }
        const payload = await initialRestorePromise;
        if (active && payload?.user) {
          setUser(payload.user);
        }
      } catch {
        if (active && !getAccessToken()) {
          clearSession();
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    restoreSession();

    return () => {
      active = false;
    };
  }, [clearSession]);

  const login = async (credentials) => {
    const res = await authService.login(credentials);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignore network errors on logout
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isSuperAdmin: user?.role === 'super_admin',
        login,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
