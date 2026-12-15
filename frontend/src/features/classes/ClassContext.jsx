import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';

const Context = createContext(null);
export const useClassPermissions = () => useContext(Context);
export function ClassProvider({ children }) {
  const [permissions, setPermissions] = useState([]), [loading, setLoading] = useState(true), [error, setError] = useState(false);
  const refresh = useCallback(async () => {
    try { const data = await authRequest('/api/classes/capabilities'); setPermissions(data.permissions || []); setError(false); }
    catch { setPermissions([]); setError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); window.addEventListener('focus', refresh); return () => window.removeEventListener('focus', refresh); }, [refresh]);
  const has = code => permissions.includes(code);
  return <Context.Provider value={{ permissions, loading, error, refresh, read:has('CLASSES_READ'), write:has('CLASSES_WRITE'), scoped:has('CLASSES_SCOPED'), self:has('CLASSES_SELF') }}>{children}</Context.Provider>;
}
