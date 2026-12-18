import React, { useId, useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity } from 'lucide-react';
import EmptyState from '../ui/EmptyState';
import {
  formatChartTime,
  formatLatency,
  formatTimestamp,
  statusColorMap,
} from '../../utils/formatters';

function CustomLatencyTooltip({ active, payload }) {
  if (!active || !Array.isArray(payload) || payload.length === 0) {
    return null;
  }

  const item = payload[0]?.payload;
  if (!item) return null;

  const statusMeta = statusColorMap[item.status] || null;

  return (
    <div className="bg-[#18181B] border border-[#27272A] rounded-lg px-3 py-2.5 shadow-xl shadow-black/50 text-xs min-w-[180px]">
      <div className="font-mono text-[11px] text-zinc-400 mb-2 border-b border-[#27272A] pb-1.5">
        {item.fullTime}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-400">Status</span>
          <span className="inline-flex items-center gap-1.5 font-mono font-medium text-zinc-200">
            <span
              className={`h-2 w-2 rounded-full ${statusMeta?.dotClass || 'bg-zinc-400'}`}
              aria-hidden="true"
            />
            {item.status}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-400">Latency</span>
          <span className="font-mono tabular-nums text-zinc-100">
            {formatLatency(item.latencyMs)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-zinc-400">HTTP</span>
          <span className="font-mono tabular-nums text-zinc-200">
            {item.statusCode !== null ? item.statusCode : '—'}
          </span>
        </div>
      </div>

      {item.errorMessage && (
        <p className="text-[11px] text-rose-400 mt-1.5 pt-1.5 border-t border-[#27272A] break-words max-w-[240px]">
          {item.errorMessage}
        </p>
      )}
    </div>
  );
}

export function LatencyChart({
  logs = [],
  degradedThresholdMs,
  heightClass = 'h-72',
  className = '',
}) {
  const rawId = useId();
  const gradientId = `latencyGradient-${rawId.replace(/:/g, '')}`;

  const chartData = useMemo(() => {
    if (!Array.isArray(logs) || logs.length === 0) return [];

    const sorted = [...logs].sort((a, b) => {
      const ta = new Date(a?.checkedAt || 0).getTime();
      const tb = new Date(b?.checkedAt || 0).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });

    return sorted.map((log, idx) => ({
      id: log?._id || log?.id || `log-${idx}`,
      checkedAt: log?.checkedAt ?? null,
      timeLabel: formatChartTime(log?.checkedAt) || `#${idx + 1}`,
      fullTime: formatTimestamp(log?.checkedAt),
      latencyMs:
        typeof log?.latencyMs === 'number' &&
        Number.isFinite(log.latencyMs) &&
        log.latencyMs >= 0
          ? Math.round(log.latencyMs)
          : null,
      statusCode:
        typeof log?.statusCode === 'number' && Number.isFinite(log.statusCode)
          ? log.statusCode
          : null,
      status: log?.status || 'UNKNOWN',
      errorMessage: log?.errorMessage || null,
    }));
  }, [logs]);

  if (!Array.isArray(logs) || logs.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No latency data yet"
        description="No checks have been recorded for this monitor yet. Trigger Ping Now or wait for the next 30s probe cycle."
        className={heightClass}
      />
    );
  }

  const numericLatencies = chartData
    .map((d) => d.latencyMs)
    .filter((v) => v !== null);

  if (numericLatencies.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No latency samples available"
        description="Recent checks did not report numeric response latencies."
        className={heightClass}
      />
    );
  }

  const maxLatency = Math.max(...numericLatencies);
  const showThresholdLine =
    typeof degradedThresholdMs === 'number' &&
    Number.isFinite(degradedThresholdMs) &&
    degradedThresholdMs > 0 &&
    maxLatency >= degradedThresholdMs * 0.65;

  return (
    <div
      data-testid="latency-chart-container"
      className={`w-full ${heightClass} min-w-0 ${className}`.trim()}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
        <AreaChart
          data={chartData}
          margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#6366F1" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="#27272A"
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="timeLabel"
            stroke="#71717A"
            tick={{
              fill: '#71717A',
              fontSize: 11,
              fontFamily: 'JetBrains Mono, monospace',
            }}
            tickLine={false}
            axisLine={{ stroke: '#27272A' }}
            minTickGap={24}
          />

          <YAxis
            stroke="#71717A"
            tick={{
              fill: '#71717A',
              fontSize: 11,
              fontFamily: 'JetBrains Mono, monospace',
            }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}ms`}
            width={56}
            allowDecimals={false}
          />

          {showThresholdLine && (
            <ReferenceLine
              y={degradedThresholdMs}
              stroke="#F59E0B"
              strokeDasharray="4 4"
              strokeOpacity={0.5}
            />
          )}

          <Tooltip
            content={<CustomLatencyTooltip />}
            cursor={{
              stroke: '#3F3F46',
              strokeWidth: 1,
              strokeDasharray: '3 3',
            }}
          />

          <Area
            type="monotone"
            dataKey="latencyMs"
            stroke="#6366F1"
            strokeWidth={2}
            fillOpacity={1}
            fill={`url(#${gradientId})`}
            connectNulls={false}
            isAnimationActive={false}
            dot={
              chartData.length <= 2
                ? { r: 3.5, fill: '#6366F1', strokeWidth: 0 }
                : false
            }
            activeDot={{
              r: 4,
              fill: '#6366F1',
              stroke: '#F4F4F5',
              strokeWidth: 1.5,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HeartbeatStrip({ logs = [], maxBars = 30, className = '' }) {
  const bars = useMemo(() => {
    const safeLogs = Array.isArray(logs) ? [...logs] : [];
    safeLogs.sort((a, b) => {
      const ta = new Date(a?.checkedAt || 0).getTime();
      const tb = new Date(b?.checkedAt || 0).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });
    const recent = safeLogs.slice(-maxBars);
    const padCount = Math.max(0, maxBars - recent.length);
    return [
      ...Array.from({ length: padCount }, (_, i) => ({
        key: `empty-${i}`,
        empty: true,
      })),
      ...recent.map((log, i) => ({
        key: log?._id || log?.id || `tick-${i}`,
        empty: false,
        status: log?.status || 'PENDING',
        latencyMs: log?.latencyMs,
        statusCode: log?.statusCode,
        checkedAt: log?.checkedAt,
        errorMessage: log?.errorMessage,
      })),
    ];
  }, [logs, maxBars]);

  const colorForStatus = (status) => {
    if (status === 'UP') return 'bg-emerald-500/90 hover:bg-emerald-400';
    if (status === 'DEGRADED') return 'bg-amber-500/90 hover:bg-amber-400';
    if (status === 'DOWN') return 'bg-rose-500/90 hover:bg-rose-400';
    return 'bg-zinc-800 hover:bg-zinc-700';
  };

  return (
    <div
      data-testid="heartbeat-strip"
      className={`flex items-center gap-1 ${className}`.trim()}
      role="img"
      aria-label={`Last ${maxBars} uptime health check ticks`}
    >
      {bars.map((bar) => {
        if (bar.empty) {
          return (
            <span
              key={bar.key}
              className="flex-1 h-7 rounded-[3px] bg-zinc-800/50 border border-zinc-800/80"
              title="No check recorded"
            />
          );
        }
        const tooltip = `${bar.status} • ${bar.statusCode ?? 'ERR'} • ${formatLatency(
          bar.latencyMs
        )} • ${formatTimestamp(bar.checkedAt)}${
          bar.errorMessage ? ` • ${bar.errorMessage}` : ''
        }`;
        return (
          <span
            key={bar.key}
            className={`flex-1 h-7 rounded-[3px] transition-colors cursor-default ${colorForStatus(
              bar.status
            )}`}
            title={tooltip}
          />
        );
      })}
    </div>
  );
}

export default LatencyChart;
