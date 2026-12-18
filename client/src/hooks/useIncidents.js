import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import incidentApi from '../api/incidentApi';

export const INCIDENTS_UPDATED_EVENT = 'opspulse:incidents-updated';

export function useIncidents({
  status = 'ALL',
  monitorId = '',
  autoFetch = true,
  pollIntervalMs = 0,
} = {}) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(Boolean(autoFetch));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const mountedRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchIncidents = useCallback(
    async (overrideParams = {}, { silent = false } = {}) => {
      const requestId = ++requestIdRef.current;
      const queryParams = {
        status: overrideParams.status !== undefined ? overrideParams.status : status,
        monitorId:
          overrideParams.monitorId !== undefined ? overrideParams.monitorId : monitorId,
      };

      if (!silent) {
        if (!hasLoadedRef.current) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }
      }

      try {
        const data = await incidentApi.listIncidents(queryParams);
        if (!mountedRef.current || requestId !== requestIdRef.current) return [];
        const list = Array.isArray(data?.incidents) ? data.incidents : [];
        setIncidents(list);
        setError(null);
        hasLoadedRef.current = true;
        return list;
      } catch (err) {
        if (!mountedRef.current || requestId !== requestIdRef.current) return [];
        setError(err?.message || 'Unable to load incidents.');
        return [];
      } finally {
        if (mountedRef.current && requestId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [status, monitorId]
  );

  useEffect(() => {
    if (!autoFetch) return;
    fetchIncidents();
  }, [autoFetch, fetchIncidents]);

  useEffect(() => {
    if (!autoFetch || !pollIntervalMs || pollIntervalMs <= 0) return undefined;
    const timer = window.setInterval(() => {
      fetchIncidents({}, { silent: true });
    }, pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [autoFetch, pollIntervalMs, fetchIncidents]);

  const refresh = useCallback(
    (overrideParams = {}) => fetchIncidents(overrideParams, { silent: false }),
    [fetchIncidents]
  );

  const updateIncident = useCallback(async (id, payload) => {
    setUpdatingId(id);
    try {
      const data = await incidentApi.updateIncident(id, payload);
      const updated = data?.incident ?? data;
      if (mountedRef.current && updated?._id) {
        setIncidents((prev) => {
          const exists = prev.some((item) => item._id === updated._id);
          return exists
            ? prev.map((item) => (item._id === updated._id ? updated : item))
            : [updated, ...prev];
        });
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(INCIDENTS_UPDATED_EVENT));
      }
      return updated;
    } finally {
      if (mountedRef.current) {
        setUpdatingId(null);
      }
    }
  }, []);

  const counts = useMemo(() => {
    const summary = {
      ALL: incidents.length,
      OPEN: 0,
      INVESTIGATING: 0,
      RESOLVED: 0,
    };
    for (const item of incidents) {
      if (item?.status && Object.prototype.hasOwnProperty.call(summary, item.status)) {
        summary[item.status] += 1;
      }
    }
    return summary;
  }, [incidents]);

  const openCount = counts.OPEN + counts.INVESTIGATING;

  return {
    incidents,
    counts,
    openCount,
    loading,
    refreshing,
    error,
    updatingId,
    refresh,
    fetchIncidents,
    updateIncident,
  };
}

export default useIncidents;
