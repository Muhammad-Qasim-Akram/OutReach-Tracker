import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest, clearToken, getToken, saveToken } from './api';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const handleUnauthorized = () => {
      clearToken();
      setUser(null);
      setStatus('unauthenticated');
    };
    window.addEventListener('outreach:unauthorized', handleUnauthorized);
    async function restore() {
      if (!getToken()) {
        if (active) setStatus('unauthenticated');
        return;
      }
      try {
        const payload = await apiRequest('/api/auth/me');
        if (active) {
          setUser(payload.user);
          setStatus('authenticated');
        }
      } catch (error) {
        if (!active) return;
        if (error.status === 401) {
          clearToken();
          setUser(null);
          setStatus('unauthenticated');
        } else {
          setStatus('unavailable');
        }
      }
    }
    restore();
    return () => {
      active = false;
      window.removeEventListener('outreach:unauthorized', handleUnauthorized);
    };
  }, [attempt]);

  const login = useCallback(async (email, password) => {
    const payload = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (!payload.token || !payload.user) throw new Error('The server returned an incomplete login response.');
    saveToken(payload.token);
    setUser(payload.user);
    setStatus('authenticated');
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // The bearer token is stateless; clearing local storage ends this client session.
    }
    clearToken();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const retryRestore = useCallback(() => {
    setStatus('loading');
    setAttempt((value) => value + 1);
  }, []);

  const value = useMemo(() => ({ status, user, login, logout, retryRestore }), [status, user, login, logout, retryRestore]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

