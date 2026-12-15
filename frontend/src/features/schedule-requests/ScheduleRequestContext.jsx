import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';
const Context = createContext({ permissions: [], loading: true, error: false });
export const useScheduleRequestPermissions = () => useContext(Context);
export function ScheduleRequestProvider({children}) {
  const [permissions,setPermissions]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(false);
  const refresh=useCallback(async()=>{try{const d=await authRequest('/api/teaching-schedule-requests/capabilities');setPermissions(d.permissions||[]);setError(false);}catch{setPermissions([]);setError(true);}finally{setLoading(false);}},[]);
  useEffect(()=>{refresh();window.addEventListener('focus',refresh);return()=>window.removeEventListener('focus',refresh)},[refresh]);
  const has=key=>permissions.includes('SCHEDULE_REQUEST_'+key);
  return <Context.Provider value={{permissions,loading,error,refresh,own:has('OWN'),review:has('REVIEW'),approve:has('APPROVE'),publish:has('PUBLISH')}}>{children}</Context.Provider>;
}
