import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PauseCircle,
  Pencil,
  Play,
  PlayCircle,
  Radio,
  SearchX,
  Trash2,
} from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { SkeletonTable } from '../ui/Skeleton';
import {
  formatLatency,
  formatRelativeTime,
  formatTimestamp,
  formatUptime,
} from '../../utils/formatters';

export function MonitorTable({
  monitors = [],
  loading = false,
  pingingIds = {},
  togglingIds = {},
  hasActiveFilters = false,
  onPing,
  onEdit,
  onToggleActive,
  onDelete,
  onClearFilters,
  onCreateClick,
}) {
  const navigate = useNavigate();

  if (loading) {
    return <SkeletonTable rows={5} />;
  }

  if (!Array.isArray(monitors) || monitors.length === 0) {
    return (
      <Card padding="none">
        {hasActiveFilters ? (
          <EmptyState
            icon={SearchX}
            title="No monitors match your filters"
            description="Adjust your search term or status filter to view monitored endpoints."
            actionLabel="Clear Filters"
            onAction={onClearFilters}
          />
        ) : (
          <EmptyState
            icon={Radio}
            title="No monitors configured yet"
            description="Create your first API monitor to start 30-second health checks, latency charts, and automated incident tracking."
            actionLabel="Create First Monitor"
            onAction={onCreateClick}
          />
        )}
      </Card>
    );
  }

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#27272A] bg-zinc-950/40 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
              <th scope="col" className="px-5 py-3.5 font-medium">
                Endpoint
              </th>
              <th scope="col" className="px-4 py-3.5 font-medium">
                Status
              </th>
              <th scope="col" className="px-4 py-3.5 font-medium">
                Latency
              </th>
              <th scope="col" className="px-4 py-3.5 font-medium">
                24h Uptime
              </th>
              <th scope="col" className="px-4 py-3.5 font-medium">
                Last Checked
              </th>
              <th scope="col" className="px-5 py-3.5 font-medium text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#27272A]">
            {monitors.map((monitor) => {
              const id = monitor._id || monitor.id;
              const isPinging = Boolean(pingingIds[id]);
              const isToggling = Boolean(togglingIds[id]);
              const isPaused = !monitor.isActive || monitor.status === 'PAUSED';
              const busy = isPinging || isToggling;

              return (
                <tr
                  key={id}
                  data-testid={`monitor-row-${id}`}
                  onClick={() => navigate(`/monitors/${id}`)}
                  className="group hover:bg-zinc-900/50 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-4 align-middle min-w-[220px]">
                    <Link
                      to={`/monitors/${id}`}
                      onClick={(e) => e.stopPropagation()}
                      className="block text-sm font-medium text-zinc-100 group-hover:text-indigo-300 transition-colors truncate max-w-[200px] sm:max-w-[260px]"
                    >
                      {monitor.name}
                    </Link>
                    <div className="flex items-center gap-2 mt-1 min-w-0">
                      <span className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-zinc-800/80 border border-[#27272A] text-zinc-300 shrink-0">
                        {monitor.method || 'GET'}
                      </span>
                      <span
                        className="font-mono tabular-nums text-xs text-zinc-400 truncate max-w-[160px] sm:max-w-[240px]"
                        title={monitor.url}
                      >
                        {monitor.url}
                      </span>
                    </div>
                  </td>

                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                    <Badge status={monitor.status} size="sm" />
                  </td>

                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                    <div className="font-mono tabular-nums text-sm text-zinc-200">
                      {formatLatency(monitor.lastLatencyMs)}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-zinc-500 mt-0.5">
                      {monitor.lastStatusCode !== null &&
                      monitor.lastStatusCode !== undefined
                        ? `HTTP ${monitor.lastStatusCode}`
                        : '—'}
                    </div>
                  </td>

                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                    <div className="font-mono tabular-nums text-sm text-zinc-200">
                      {formatUptime(monitor.uptime24h)}
                    </div>
                    <div className="font-mono tabular-nums text-[11px] text-zinc-500 mt-0.5">
                      Avg {formatLatency(monitor.avgLatency24h)}
                    </div>
                  </td>

                  <td className="px-4 py-4 align-middle whitespace-nowrap">
                    <span
                      className="font-mono tabular-nums text-xs text-zinc-400"
                      title={formatTimestamp(monitor.lastCheckedAt)}
                    >
                      {formatRelativeTime(monitor.lastCheckedAt)}
                    </span>
                  </td>

                  <td className="px-5 py-4 align-middle whitespace-nowrap text-right">
                    <div
                      className="flex items-center justify-end gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={isPinging}
                        disabled={busy}
                        onClick={() => onPing?.(monitor)}
                        aria-label={`Ping Now ${monitor.name}`}
                        title="Ping Now"
                        leftIcon={<Play className="h-3.5 w-3.5" />}
                      >
                        Ping Now
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        loading={isToggling}
                        disabled={busy}
                        onClick={() => onToggleActive?.(monitor)}
                        aria-label={isPaused ? 'Resume monitor' : 'Pause monitor'}
                        title={isPaused ? 'Resume monitor' : 'Pause monitor'}
                      >
                        {isPaused ? (
                          <PlayCircle className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <PauseCircle className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                        )}
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onEdit?.(monitor)}
                        aria-label="Edit monitor"
                        title="Edit monitor"
                      >
                        <Pencil className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={busy}
                        onClick={() => onDelete?.(monitor)}
                        aria-label="Delete monitor"
                        title="Delete monitor"
                        className="text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export default MonitorTable;
