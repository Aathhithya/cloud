import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Edit3,
  RefreshCw,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import monitorApi from '../api/monitorApi';
import { INCIDENTS_UPDATED_EVENT } from '../hooks/useIncidents';
import {
  HeartbeatStrip,
  LatencyChart,
} from '../components/monitors/LatencyChart';
import { MonitorFormModal } from '../components/monitors/MonitorFormModal';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Skeleton, SkeletonCard } from '../components/ui/Skeleton';
import {
  formatDuration,
  formatElapsedSince,
  formatLatency,
  formatTimestamp,
  formatUptime,
} from '../utils/formatters';

function getUptimeClass(uptime) {
  if (typeof uptime !== 'number' || !Number.isFinite(uptime)) return 'text-zinc-300';
  if (uptime >= 99) return 'text-emerald-400';
  if (uptime >= 95) return 'text-amber-400';
  return 'text-rose-400';
}

function getStatusCodeClass(code) {
  if (typeof code !== 'number') return 'text-zinc-500';
  if (code >= 200 && code < 300) return 'text-emerald-400';
  if (code >= 300 && code < 400) return 'text-amber-400';
  return 'text-rose-400';
}

export function MonitorDetailPage() {
  const { id } = useParams();

  const [monitor, setMonitor] = useState(null);
  const [stats24h, setStats24h] = useState(null);
  const [recentLogs, setRecentLogs] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pinging, setPinging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const fetchDetail = useCallback(
    async ({ silent = false } = {}) => {
      if (!id) return;
      if (!silent) {
        setLoading(true);
      }
      try {
        const data = await monitorApi.getMonitor(id);
        setMonitor(data?.monitor ?? null);
        setStats24h(data?.stats24h ?? null);
        setRecentLogs(Array.isArray(data?.recentLogs) ? data.recentLogs : []);
        setIncidents(Array.isArray(data?.incidents) ? data.incidents : []);
        setError(null);
      } catch (err) {
        setError(err?.message || 'Failed to load monitor details');
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [id]
  );

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  const handleCopyUrl = async () => {
    if (!monitor?.url) return;
    try {
      await navigator.clipboard.writeText(monitor.url);
      setCopied(true);
      toast.success('Endpoint URL copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Failed to copy URL');
    }
  };

  const handlePingNow = async () => {
    if (!id || pinging) return;
    setPinging(true);
    try {
      const result = await monitorApi.pingMonitor(id);
      const checkLog = result?.checkLog || result?.log || {};
      const codeText =
        typeof checkLog.statusCode === 'number'
          ? `HTTP ${checkLog.statusCode}`
          : 'No status';
      const msg = `${checkLog.status || 'CHECKED'} • ${codeText} • ${formatLatency(
        checkLog.latencyMs
      )}`;

      if (checkLog.status === 'DOWN') {
        toast.error(
          checkLog.errorMessage ? `${msg} (${checkLog.errorMessage})` : msg
        );
      } else if (checkLog.status === 'DEGRADED') {
        toast(msg, { icon: '⚠️' });
      } else {
        toast.success(msg);
      }

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(INCIDENTS_UPDATED_EVENT));
      }
      await fetchDetail({ silent: true });
    } catch (err) {
      toast.error(err?.message || 'Failed to ping monitor');
    } finally {
      setPinging(false);
    }
  };

  const handleEditSubmit = async (payload) => {
    const data = await monitorApi.updateMonitor(id, payload);
    if (data?.monitor) {
      setMonitor(data.monitor);
    }
    toast.success(`Updated "${payload.name}"`);
    await fetchDetail({ silent: true });
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-4 w-80 max-w-full" />
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-9 w-28 rounded-lg" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="bg-[#111114] border border-[#27272A] rounded-xl p-5">
          <Skeleton className="h-4 w-40 mb-4" />
          <Skeleton className="h-8 w-full" />
        </div>
        <div className="bg-[#111114] border border-[#27272A] rounded-xl p-5">
          <Skeleton className="h-4 w-40 mb-4" />
          <Skeleton className="h-[280px] w-full" />
        </div>
      </div>
    );
  }

  if (error || !monitor) {
    return (
      <div className="space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Monitors
        </Link>

        <div className="bg-[#111114] border border-[#27272A] rounded-xl">
          <EmptyState
            icon={AlertCircle}
            title="Monitor unavailable"
            description={error || 'The requested monitor could not be found.'}
            action={
              <div className="flex items-center gap-2.5">
                <Button variant="secondary" size="sm" onClick={() => fetchDetail()}>
                  Retry
                </Button>
                <Link to="/">
                  <Button variant="primary" size="sm">
                    Return to Dashboard
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const effectiveStatus = monitor.isActive === false ? 'PAUSED' : monitor.status;
  const minMaxText =
    typeof stats24h?.minLatency24h === 'number' &&
    typeof stats24h?.maxLatency24h === 'number'
      ? `${stats24h.minLatency24h} / ${stats24h.maxLatency24h} ms`
      : '—';

  const metrics = [
    {
      label: '24h Uptime',
      value: formatUptime(stats24h?.uptime24h),
      valueClass: getUptimeClass(stats24h?.uptime24h),
      sub: `${stats24h?.totalChecks24h ?? 0} checks recorded`,
      icon: ShieldCheck,
    },
    {
      label: 'Avg Latency',
      value: formatLatency(stats24h?.avgLatency24h),
      valueClass: 'text-zinc-100',
      sub: `Degraded > ${monitor.degradedThresholdMs ?? 1500} ms`,
      icon: Activity,
    },
    {
      label: 'Min / Max Latency',
      value: minMaxText,
      valueClass: 'text-zinc-100',
      sub: `Timeout ${monitor.timeoutMs ?? 5000} ms`,
      icon: Clock,
    },
    {
      label: 'Check Interval',
      value: `${monitor.intervalSeconds ?? 60}s`,
      valueClass: 'text-zinc-100',
      sub: `Expects HTTP ${monitor.expectedStatus ?? 200}`,
      icon: Timer,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-100 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Monitors
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold text-zinc-100 tracking-tight truncate">
                {monitor.name}
              </h1>
              <Badge status={effectiveStatus} size="md" />
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-zinc-800/90 text-zinc-300 border border-[#27272A]">
                {monitor.method || 'GET'}
              </span>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                title="Copy endpoint URL"
                className="group inline-flex items-center gap-2 max-w-full rounded-lg border border-[#27272A] bg-[#111114] hover:border-zinc-700 px-3 py-1.5 text-xs font-mono text-zinc-300 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <span className="truncate">{monitor.url}</span>
                {copied ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 shrink-0 text-zinc-500 group-hover:text-zinc-200 transition-colors" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setIsEditOpen(true)}
              leftIcon={<Edit3 className="h-4 w-4" />}
            >
              Edit Monitor
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={handlePingNow}
              loading={pinging}
              leftIcon={<RefreshCw className="h-4 w-4" />}
            >
              Ping Now
            </Button>
          </div>
        </div>
      </div>

      {/* 4-Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className="bg-[#111114] border border-[#27272A] rounded-xl p-5 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                  {m.label}
                </span>
                <Icon className="h-4 w-4 text-zinc-500 shrink-0" aria-hidden="true" />
              </div>
              <div
                className={`text-xl font-semibold font-mono tabular-nums tracking-tight ${m.valueClass}`}
              >
                {m.value}
              </div>
              <p className="text-xs text-zinc-500 font-mono tabular-nums">{m.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Heartbeat Strip */}
      <Card
        title="Heartbeat History"
        subtitle="Last 30 health check probes"
        action={
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-emerald-500" />
              UP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-amber-500" />
              DEGRADED
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-rose-500" />
              DOWN
            </span>
          </div>
        }
      >
        <HeartbeatStrip logs={recentLogs} count={30} />
      </Card>

      {/* Latency Area Chart */}
      <Card
        title="Response Latency"
        subtitle={`Probe round-trip time across the last ${recentLogs.length} checks`}
        action={
          typeof monitor.degradedThresholdMs === 'number' && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-amber-400/90">
              <span className="w-3 border-t border-dashed border-amber-400" />
              Threshold {monitor.degradedThresholdMs} ms
            </span>
          )
        }
      >
        <LatencyChart
          logs={recentLogs}
          height={280}
          degradedThresholdMs={monitor.degradedThresholdMs}
        />
      </Card>

      {/* Recent Check Logs & Incident History */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Check Logs Table */}
        <div className="xl:col-span-2">
          <Card
            title="Recent Check Logs"
            subtitle={`Showing ${Math.min(recentLogs.length, 25)} most recent probes`}
            padding="none"
          >
            {recentLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No checks recorded yet"
                description="Click Ping Now above to run an immediate health check."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#27272A] bg-zinc-950/50">
                      <th className="px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 whitespace-nowrap">
                        Timestamp
                      </th>
                      <th className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 whitespace-nowrap">
                        Status
                      </th>
                      <th className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 text-right whitespace-nowrap">
                        HTTP
                      </th>
                      <th className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400 text-right whitespace-nowrap">
                        Latency
                      </th>
                      <th className="px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                        Details
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#27272A]">
                    {recentLogs.slice(0, 25).map((log) => (
                      <tr
                        key={log._id}
                        className="hover:bg-zinc-900/40 transition-colors"
                      >
                        <td className="px-5 py-2.5 text-xs font-mono tabular-nums text-zinc-400 whitespace-nowrap">
                          {formatTimestamp(log.checkedAt)}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <Badge status={log.status} size="sm" pulse={false} />
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right text-xs font-mono tabular-nums whitespace-nowrap ${getStatusCodeClass(
                            log.statusCode
                          )}`}
                        >
                          {log.statusCode ?? '—'}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-mono tabular-nums text-zinc-200 whitespace-nowrap">
                          {formatLatency(log.latencyMs)}
                        </td>
                        <td className="px-5 py-2.5 text-xs text-zinc-400 max-w-[260px] truncate">
                          {log.errorMessage ? (
                            <span className="text-rose-400" title={log.errorMessage}>
                              {log.errorMessage}
                            </span>
                          ) : (
                            <span className="text-zinc-500">OK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Incident History */}
        <div className="xl:col-span-1">
          <Card
            title="Incident History"
            subtitle={`${incidents.length} recorded`}
            padding="none"
            action={
              <Link
                to="/incidents"
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          >
            {incidents.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title="No incidents"
                description="This monitor has no recorded outage or degradation incidents."
              />
            ) : (
              <div className="divide-y divide-[#27272A]">
                {incidents.map((incident) => {
                  const durationLabel =
                    incident.status === 'RESOLVED' &&
                    typeof incident.durationSeconds === 'number'
                      ? formatDuration(incident.durationSeconds)
                      : formatElapsedSince(incident.startedAt, incident.resolvedAt);

                  return (
                    <Link
                      key={incident._id}
                      to="/incidents"
                      className="block px-5 py-3.5 hover:bg-zinc-900/50 transition-colors group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-zinc-200 group-hover:text-indigo-400 transition-colors line-clamp-2">
                          {incident.title || 'Service incident'}
                        </p>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <Badge status={incident.status} size="sm" />
                        {incident.severity && (
                          <Badge
                            status={incident.severity}
                            size="sm"
                            dot={false}
                            pulse={false}
                          />
                        )}
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-500">
                        <span>{formatTimestamp(incident.startedAt)}</span>
                        <span>{durationLabel}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Edit Monitor Modal */}
      <MonitorFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
        monitor={monitor}
      />
    </div>
  );
}

export default MonitorDetailPage;
