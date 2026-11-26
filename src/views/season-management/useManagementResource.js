import { useEffect, useState } from 'react';

export function useManagementResource(api, query, enabled = true) {
  const [result, setResult] = useState(null);
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify(query);
  const value = enabled && result?.api === api && result?.key === key && result?.revision === revision ? result : null;
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    Promise.resolve().then(() => api.read(JSON.parse(key))).then(
      (data) => { if (current) setResult({ api, key, revision, data }); },
      (error) => { if (current) setResult({ api, key, revision, error: error.message }); },
    );
    return () => { current = false; };
  }, [api, key, revision, enabled]);
  return { data: value?.data, error: value?.error, loading: enabled && !value, refresh: () => setRevision((n) => n + 1) };
}
