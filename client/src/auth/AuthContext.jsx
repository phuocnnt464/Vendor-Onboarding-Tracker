import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { App as AntApp } from 'antd';
import { api, onUnauthorized, tokenStorage } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { message } = AntApp.useApp();
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(Boolean(tokenStorage.get()));

  // Tải lại trang: kiểm tra token trong sessionStorage còn hợp lệ không.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    api
      .me()
      .then(setUser)
      .catch(() => tokenStorage.clear())
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => {
    onUnauthorized(() => {
      setUser((prev) => {
        if (prev) message.info('Your session has expired. Please sign in again.');
        return null;
      });
    });
    return () => onUnauthorized(null);
  }, [message]);

  const login = useCallback(async (username, password) => {
    const { token, user: u } = await api.login(username, password);
    tokenStorage.set(token);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // token có thể đã mất hiệu lực; vẫn đăng xuất phía client
    }
    tokenStorage.clear();
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, checking, login, logout }), [user, checking, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
