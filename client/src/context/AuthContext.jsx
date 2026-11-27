import React, { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import api, { TOKEN_STORAGE_KEY, USER_STORAGE_KEY, extractErrorMessage } from '../services/api';
import authService from '../services/authService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem('token') || null);
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem(USER_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem('token')));

  const applyToken = useCallback((nextToken) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      localStorage.setItem('token', nextToken);
      api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
      setToken(nextToken);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem('token');
      delete api.defaults.headers.common.Authorization;
      setToken(null);
    }
  }, []);

  const applyUser = useCallback((nextUser) => {
    if (nextUser) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
      setUser(nextUser);
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function hydrateSession() {
      const existingToken = localStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem('token');
      if (!existingToken) {
        setLoading(false);
        return;
      }

      api.defaults.headers.common.Authorization = `Bearer ${existingToken}`;
      try {
        const me = await authService.getMe();
        if (!cancelled) {
          const resolvedUser = me?.user || me;
          applyUser(resolvedUser);
          setToken(existingToken);
        }
      } catch {
        if (!cancelled) {
          applyToken(null);
          applyUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    hydrateSession();

    return () => {
      cancelled = true;
    };
  }, [applyToken, applyUser]);

  const login = useCallback(
    async (email, password) => {
      try {
        const result = await authService.login(email, password);
        const nextToken = result?.token || result?.accessToken;
        const nextUser = result?.user || (result?.email ? result : null);

        if (!nextToken) {
          throw new Error('Authentication token missing in server response');
        }

        applyToken(nextToken);
        applyUser(nextUser);
        return { token: nextToken, user: nextUser };
      } catch (err) {
        throw new Error(extractErrorMessage(err, 'Invalid email or password'));
      }
    },
    [applyToken, applyUser]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    applyToken(null);
    applyUser(null);
  }, [applyToken, applyUser]);

  const value = useMemo(
    () => ({
      user,
      token,
      login,
      logout,
      isAuthenticated: Boolean(token && user),
      role: user?.role || null,
      loading,
    }),
    [user, token, login, logout, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthContext;
