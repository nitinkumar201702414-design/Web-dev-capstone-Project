import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

const AuthContext = createContext(null);
const API = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

async function raw(path, { method = 'GET', body, token } = {}) {
  try {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${API}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  } catch {
    return {
      res: { ok: false, status: 0 },
      data: { message: 'Cannot reach the server. Start the API and try again.' },
    };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const refreshPromiseRef = useRef(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setUser(null);
  }, []);

  const storeSession = useCallback((data) => {
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('refreshToken', data.refreshToken);
    setUser(data.user);
  }, []);

  const refreshSession = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;

    const run = (async () => {
      const refreshToken = localStorage.getItem('refreshToken');
      if (!refreshToken) {
        clearSession();
        return null;
      }
      const { res, data } = await raw('/auth/refresh', { method: 'POST', body: { refreshToken } });
      if (!res.ok) {
        clearSession();
        return null;
      }
      storeSession(data.data);
      return data.data.accessToken;
    })();

    refreshPromiseRef.current = run;
    try {
      return await run;
    } finally {
      refreshPromiseRef.current = null;
    }
  }, [clearSession, storeSession]);

  const api = useCallback(async (path, { method = 'GET', body } = {}) => {
    const exec = (token) => raw(path, { method, body, token });
    let token = localStorage.getItem('accessToken');
    let { res, data } = await exec(token);
    if (res.status === 401) {
      const next = await refreshSession();
      if (!next) {
        const error = new Error(data.message || 'Please log in again');
        error.status = 401;
        throw error;
      }
      ({ res, data } = await exec(next));
    }
    if (!res.ok) {
      const error = new Error(data.message || 'Request failed');
      error.status = res.status;
      throw error;
    }
    return data;
  }, [refreshSession]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const access = localStorage.getItem('accessToken');
        const refresh = localStorage.getItem('refreshToken');
        if (!access && !refresh) return;
        if (access) {
          const { res, data } = await raw('/auth/me', { token: access });
          if (res.ok) {
            if (!cancelled) setUser(data.data.user);
            return;
          }
        }
        if (!cancelled) await refreshSession();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshSession]);

  const login = useCallback(async (email, password) => {
    const { res, data } = await raw('/auth/login', { method: 'POST', body: { email, password } });
    if (!res.ok) throw new Error(data.message || 'Login failed');
    storeSession(data.data);
  }, [storeSession]);

  const register = useCallback(async (payload) => {
    const { res, data } = await raw('/auth/register', { method: 'POST', body: payload });
    if (!res.ok) throw new Error(data.message || 'Could not create account');
    storeSession(data.data);
  }, [storeSession]);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      await raw('/auth/logout', { method: 'POST', body: { refreshToken } });
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, api }),
    [user, loading, login, register, logout, api]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
