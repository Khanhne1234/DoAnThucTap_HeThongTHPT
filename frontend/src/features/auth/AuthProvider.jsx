import { createContext, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';
import { authErrorKey } from '../../api/auth.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function restore() {
    setLoading(true);
    setError('');
    try {
      const data = await authRequest('/api/auth/me');
      setUser(data.user);
    } catch (failure) {
      setUser(null);
      if (failure.status !== 401) setError(authErrorKey(failure));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    restore();
    const expire = () => setUser(null);
    window.addEventListener('auth:expired', expire);
    return () => window.removeEventListener('auth:expired', expire);
  }, []);

  async function login(username, password) {
    const data = await authRequest('/api/auth/login', { method: 'POST', body: { username, password } });
    setUser(data.user ?? null);
    setError('');
    return data;
  }

  async function logout() {
    try {
      await authRequest('/api/auth/logout', { method: 'POST' });
    } catch (failure) {
      if (failure.status !== 401) throw failure;
    }
    setUser(null);
  }

  return <AuthContext.Provider value={{ user, loading, error, restore, login, logout, finishOtp: setUser }}>{children}</AuthContext.Provider>;
}
