import { useEffect, useState } from 'react';
import { authRequest } from '../../api/auth.js';

// The identity/path key and abort prevent stale responses from another child or session.
export function useData(path, identity, revision) {
  const [value,setValue] = useState(null);
  useEffect(() => {
    if (!path) return undefined;
    const controller = new AbortController();
    authRequest(path,{signal:controller.signal}).then(data=>{
      if (!controller.signal.aborted) setValue({path,identity,revision,data});
    }).catch(error=>{ if (!controller.signal.aborted) setValue({path,identity,revision,error}); });
    return () => controller.abort();
  },[path,identity,revision]);
  if (!path) return {};
  if (!value || value.path!==path || value.identity!==identity || value.revision!==revision) return {loading:true};
  return value;
}
