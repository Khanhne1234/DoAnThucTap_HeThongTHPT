import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';

const CatalogContext = createContext(null);
export const useCatalogPermissions = () => useContext(CatalogContext);

export function CatalogProvider({ children }) {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const data = await authRequest('/api/catalog/capabilities');
      setPermissions(Array.isArray(data.permissions) ? data.permissions : []);
      setError(false);
    } catch {
      setPermissions([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener('catalog:changed', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('catalog:changed', refresh);
    };
  }, [refresh]);

  return <CatalogContext.Provider value={{
    permissions,
    canRead: permissions.includes('CATALOG_READ'),
    canWrite: permissions.includes('CATALOG_WRITE'),
    loading, error, refresh,
  }}>{children}</CatalogContext.Provider>;
}
