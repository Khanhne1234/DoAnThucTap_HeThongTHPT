import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';

const TeacherContext = createContext(null);
export const useTeacherPermissions = () => useContext(TeacherContext);

export function TeacherProvider({ children }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const data = await authRequest('/api/teachers/capabilities');
      setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
      setError(false);
    } catch {
      setPermissions([]);
      setError(true);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [refresh]);
  return <TeacherContext.Provider value={{ permissions, loading, error, refresh,
    canRead: permissions.includes('TEACHERS_READ'), canWrite: permissions.includes('TEACHERS_WRITE'),
    canSelf: permissions.includes('TEACHERS_SELF') }}>{children}</TeacherContext.Provider>;
}
