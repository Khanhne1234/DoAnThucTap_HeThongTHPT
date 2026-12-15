import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';

const ProfileContext = createContext(null);
export const useProfilePermissions = () => useContext(ProfileContext);

export function ProfileProvider({ children }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    try { const data = await authRequest('/api/profiles/capabilities'); setPermissions(data.permissions || []); setError(false); }
    catch { setPermissions([]); setError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);
  const has = name => permissions.includes(name);
  return <ProfileContext.Provider value={{ permissions, loading, error, refresh,
    studentRead: has('STUDENTS_READ'), studentWrite: has('STUDENTS_WRITE'), studentScoped: has('STUDENTS_SCOPED'),
    studentSelf: has('STUDENTS_SELF'), guardianRead: has('GUARDIANS_READ'), guardianWrite: has('GUARDIANS_WRITE'), guardianSelf: has('GUARDIANS_SELF') }}>{children}</ProfileContext.Provider>;
}
