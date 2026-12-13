import { useCallback, useEffect, useState } from 'react';
import { ownerApi } from './api.js';

export function useModuleData(moduleId) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const next = await ownerApi.module.get(moduleId);
      setData(next);
    } catch (err) {
      setError(err.message || 'Could not load workspace data.');
    } finally {
      setLoading(false);
    }
  }, [moduleId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, loading, error, reload };
}
