import { useCallback, useEffect, useRef, useState } from 'react';
import monitorApi from '../api/monitorApi';
import { INCIDENTS_UPDATED_EVENT } from './useIncidents';

const DEFAULT_KPIS = {
  totalMonitors: 0,
  upCount: 0,
  avgUptime24h: null,
  avgLatency24h: null,
  openIncidents: 0,
};

export function useMonitors(initialFilters = { search: '', status: 'ALL' }) {
  const [monitors, setMonitors] = useState([]);
  const [kpis, setKpis] = useState(DEFAULT_KPIS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    search: initialFilters?.search ?? '',
    status: initialFilters?.status ?? 'ALL',
  });
  const [pingingIds, setPingingIds] = useState({});
  const [togglingIds, setTogglingIds] = useState({});

  const mountedRef = useRef(true);
  const hasLoadedRef = useRef(false);
  const requestIdRef = useRef(0);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const pingInFlightRef = useRef(new Set());
  const toggleInFlightRef = useRef(new Set());

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchMonitors = useCallback(
    async (activeFilters = filtersRef.current, { silent = false } = {}) => {
      const reqId = ++requestIdRef.current;

      if (!silent) {
        if (!hasLoadedRef.current) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }
      }

      try {
        const data = await monitorApi.listMonitors({
          search: activeFilters?.search?.trim() || undefined,
          status: activeFilters?.status || 'ALL',
        });

        if (!mountedRef.current || reqId !== requestIdRef.current) {
          return null;
        }

        setMonitors(Array.isArray(data?.monitors) ? data.monitors : []);
        setKpis(data?.kpis ? { ...DEFAULT_KPIS, ...data.kpis } : DEFAULT_KPIS);
        setError(null);
        hasLoadedRef.current = true;
        return data;
      } catch (err) {
        if (!mountedRef.current || reqId !== requestIdRef.current) {
          return null;
        }
        setError(err?.message || 'Failed to load monitors');
        return null;
      } finally {
        if (mountedRef.current && reqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    const hasSearch = Boolean(filters.search && filters.search.trim().length > 0);
    if (!hasSearch) {
      fetchMonitors(filters);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      fetchMonitors(filters);
    }, 150);

    return () => window.clearTimeout(timer);
  }, [filters.search, filters.status, fetchMonitors]);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search }));
  }, []);

  const setStatus = useCallback((status) => {
    setFilters((prev) => ({ ...prev, status }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ search: '', status: 'ALL' });
  }, []);

  const refetch = useCallback(
    (options = { silent: false }) => fetchMonitors(filtersRef.current, options),
    [fetchMonitors]
  );

  const createMonitor = useCallback(
    async (payload) => {
      const data = await monitorApi.createMonitor(payload);
      await fetchMonitors(filtersRef.current, { silent: true });
      return data?.monitor ?? data;
    },
    [fetchMonitors]
  );

  const updateMonitor = useCallback(
    async (id, payload) => {
      const data = await monitorApi.updateMonitor(id, payload);
      const updated = data?.monitor ?? data;
      if (mountedRef.current && updated?._id) {
        setMonitors((prev) =>
          prev.map((m) => (String(m._id) === String(id) ? { ...m, ...updated } : m))
        );
      }
      await fetchMonitors(filtersRef.current, { silent: true });
      return updated;
    },
    [fetchMonitors]
  );

  const toggleMonitorActive = useCallback(
    async (monitor) => {
      const id = monitor?._id;
      if (!id || toggleInFlightRef.current.has(id)) return null;

      toggleInFlightRef.current.add(id);
      setTogglingIds((prev) => ({ ...prev, [id]: true }));

      try {
        const data = await monitorApi.updateMonitor(id, {
          isActive: !monitor.isActive,
        });
        const updated = data?.monitor ?? data;
        if (mountedRef.current && updated?._id) {
          setMonitors((prev) =>
            prev.map((m) => (String(m._id) === String(id) ? { ...m, ...updated } : m))
          );
        }
        await fetchMonitors(filtersRef.current, { silent: true });
        return updated;
      } finally {
        toggleInFlightRef.current.delete(id);
        if (mountedRef.current) {
          setTogglingIds((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      }
    },
    [fetchMonitors]
  );

  const deleteMonitor = useCallback(
    async (id) => {
      const data = await monitorApi.deleteMonitor(id);
      if (mountedRef.current) {
        setMonitors((prev) => prev.filter((m) => String(m._id) !== String(id)));
      }
      await fetchMonitors(filtersRef.current, { silent: true });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(INCIDENTS_UPDATED_EVENT));
      }
      return data;
    },
    [fetchMonitors]
  );

  const pingNow = useCallback(
    async (id) => {
      if (!id || pingInFlightRef.current.has(id)) return null;

      pingInFlightRef.current.add(id);
      setPingingIds((prev) => ({ ...prev, [id]: true }));

      try {
        const data = await monitorApi.pingMonitor(id);
        if (mountedRef.current && data?.monitor?._id) {
          setMonitors((prev) =>
            prev.map((m) =>
              String(m._id) === String(id) ? { ...m, ...data.monitor } : m
            )
          );
        }
        await fetchMonitors(filtersRef.current, { silent: true });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent(INCIDENTS_UPDATED_EVENT));
        }
        return data;
      } finally {
        pingInFlightRef.current.delete(id);
        if (mountedRef.current) {
          setPingingIds((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
      }
    },
    [fetchMonitors]
  );

  return {
    monitors,
    kpis,
    loading,
    refreshing,
    error,
    filters,
    setFilters,
    setSearch,
    setStatus,
    clearFilters,
    pingingIds,
    togglingIds,
    refetch,
    createMonitor,
    updateMonitor,
    toggleMonitorActive,
    deleteMonitor,
    pingNow,
  };
}

export default useMonitors;
