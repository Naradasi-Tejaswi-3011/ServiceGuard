import { useCallback, useEffect, useRef, useState } from 'react';
import { extractErrorMessage } from '../services/api';

/**
 * Wraps async API calls with { data, loading, error, refetch }.
 * Pass immediate = false if execution should be triggered manually.
 */
export function useApi(apiFn, deps = [], options = {}) {
  const { immediate = true, initialData = null } = options;
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);
  const apiFnRef = useRef(apiFn);

  apiFnRef.current = apiFn;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const execute = useCallback(async (...args) => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFnRef.current(...args);
      if (mountedRef.current) {
        setData(result);
      }
      return result;
    } catch (err) {
      const message = extractErrorMessage(err, 'Failed to fetch data');
      if (mountedRef.current) {
        setError(message);
      }
      return null;
    } finally {
      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (immediate) {
      execute();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [immediate, execute, ...deps]);

  return {
    data,
    loading,
    error,
    refetch: execute,
    setData,
  };
}

export default useApi;
