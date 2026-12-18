import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import Card from '../ui/Card';
import EmptyState from '../ui/EmptyState';
import { SkeletonTable } from '../ui/Skeleton';
import {
  formatDuration,
  formatElapsedSince,
  formatRelativeTime,
  formatTimestamp,
} from '../../utils/formatters';

const STATUS_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'INVESTIGATING', label: 'Investigating' },
  { key: 'RESOLVED', label: 'Resolved' },
];

function getMonitorMeta(incident) {
  const ref = incident?.monitorId;
  if (ref && typeof ref === 'object') {
    return {
      id: ref._id || ref.id || null,
      name: ref.name || 'Unnamed Monitor',
      url: ref.url || '',
      method: ref.method || '',
    };
  }
  return {
    id: typeof ref === 'string' ? ref : null,
    name: 'Monitor',
    url: '',
    method: '',
  };
}

export function IncidentList({
  incidents = [],
  loading = false,
  error = null,
  statusFilter,
  onStatusFilterChange,
  selectedIncidentId = null,
  onSelectIncident,
  onRetry,
  showMonitorLink = true,
  className = '',
}) {
  const [internalFilter, setInternalFilter] = useState('ALL');
  const [, setTick] = useState(0);

  const activeFilter = statusFilter !== undefined ? statusFilter : internalFilter;
  const handleFilterChange = (next) => {
    if (onStatusFilterChange) {
      onStatusFilterChange(next);
    } else {
      setInternalFilter(next);
    }
  };

  const hasActiveIncidents = useMemo(
    () =>
      incidents.some(
        (inc) => inc?.status === 'OPEN' || inc?.status === 'INVESTIGATING'
      ),
    [incidents]
  );

  useEffect(() => {
    if (!hasActiveIncidents) return undefined;
    const interval = window.setInterval(() => {
      setTick((t) => (t + 1) % 1000000);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasActiveIncidents]);

  const counts = useMemo(() => {
    const map = { ALL: incidents.length, OPEN: 0, INVESTIGATING: 0, RESOLVED: 0 };
    for (const item of incidents) {
      if (item?.status && Object.prototype.hasOwnProperty.call(map, item.status)) {
        map[item.status] += 1;
      }
    }
    return map;
  }, [incidents]);

  const filteredIncidents = useMemo(() => {
    if (activeFilter === 'ALL') return incidents;
    return incidents.filter((inc) => inc?.status === activeFilter);
  }, [incidents, activeFilter]);

  if (loading) {
    return <SkeletonTable rows={5} className={className} />;
  }

  if (error && incidents.length === 0) {
    return (
      <Card className={className} padding="lg">
        <div className="flex flex-col items-center justify-center text-center py-8 gap-3">
          <div className="h-11 w-11 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-center">
            <AlertCircle className="h-5 w-5 text-rose-400" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Failed to load incidents
            </h3>
            <p className="text-xs text-zinc-400 mt-1">{error}</p>
          </div>
          {onRetry && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={onRetry}
            >
              Retry
            </Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card padding="none" className={className}>
      {/* Status Filter Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#27272A] flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter incidents by status"
          className="inline-flex flex-wrap items-center gap-1.5"
        >
          {STATUS_TABS.map((tab) => {
            const isSelected = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`incident-filter-${tab.key.toLowerCase()}`}
                onClick={() => handleFilterChange(tab.key)}
                className={[
                  'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]',
                  isSelected
                    ? 'bg-[#6366F1]/15 text-indigo-300 border-[#6366F1]/35'
                    : 'bg-[#09090B] text-zinc-400 hover:text-zinc-200 border-[#27272A] hover:border-zinc-700',
                ].join(' ')}
              >
                <span>{tab.label}</span>
                <span
                  className={[
                    'font-mono tabular-nums text-[11px] px-1.5 py-0.5 rounded-full',
                    isSelected
                      ? 'bg-[#6366F1]/25 text-indigo-200'
                      : 'bg-zinc-900 text-zinc-400',
                  ].join(' ')}
                >
                  {counts[tab.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-xs font-mono tabular-nums text-zinc-500">
          Showing {filteredIncidents.length} of {incidents.length}
        </span>
      </div>

      {/* Empty States */}
      {incidents.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="All systems operational"
          description="No incidents have been recorded yet. Active incidents are created automatically whenever a monitor probe fails."
        />
      ) : filteredIncidents.length === 0 ? (
        <EmptyState
          icon={Filter}
          title={`No ${activeFilter.toLowerCase()} incidents`}
          description="There are no incidents matching the selected status filter."
          actionLabel="Show All Incidents"
          onAction={() => handleFilterChange('ALL')}
        />
      ) : (
        <div className="divide-y divide-[#27272A]">
          {filteredIncidents.map((incident) => {
            const monitor = getMonitorMeta(incident);
            const isSelected = selectedIncidentId === incident._id;
            const isResolved = incident.status === 'RESOLVED';
            const durationText =
              isResolved && typeof incident.durationSeconds === 'number'
                ? formatDuration(incident.durationSeconds)
                : formatElapsedSince(incident.startedAt, incident.resolvedAt);
            const hasNotes = Boolean(incident.runbookNotes?.trim());

            return (
              <div
                key={incident._id}
                data-testid={`incident-row-${incident._id}`}
                onClick={() => onSelectIncident?.(incident)}
                className={[
                  'px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 cursor-pointer transition-colors',
                  isSelected
                    ? 'bg-[#6366F1]/10'
                    : 'hover:bg-[#18181B]/70',
                ].join(' ')}
              >
                {/* Left: Status, Severity, Monitor & Error Summary */}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge status={incident.status} size="sm" />
                    <Badge status={incident.severity} dot={false} size="sm" />

                    {showMonitorLink && monitor.id ? (
                      <Link
                        to={`/monitors/${monitor.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="text-sm font-semibold text-zinc-100 hover:text-indigo-300 transition-colors truncate"
                      >
                        {monitor.name}
                      </Link>
                    ) : (
                      <span className="text-sm font-semibold text-zinc-100 truncate">
                        {monitor.name}
                      </span>
                    )}

                    {monitor.url && (
                      <span className="hidden sm:inline font-mono text-xs text-zinc-500 truncate max-w-xs">
                        {monitor.url}
                      </span>
                    )}
                  </div>

                  <p className="font-mono text-xs text-zinc-300 truncate">
                    {incident.errorSummary || 'Service probe failed'}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                    <span title={formatTimestamp(incident.startedAt)}>
                      Started {formatRelativeTime(incident.startedAt)}
                    </span>
                    {hasNotes && (
                      <span className="inline-flex items-center gap-1 text-indigo-400">
                        <FileText className="h-3 w-3" aria-hidden="true" />
                        Runbook notes
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Numeric Telemetry & Drawer Trigger */}
                <div className="flex items-center justify-between lg:justify-end gap-5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-[#27272A]/70">
                  <div className="flex items-center gap-5">
                    <div className="text-left lg:text-right">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                        Failures
                      </div>
                      <div
                        data-testid="incident-failure-count"
                        className="font-mono tabular-nums text-sm font-semibold text-zinc-100"
                      >
                        {incident.failureCount ?? 1}
                      </div>
                    </div>

                    <div className="text-left lg:text-right min-w-[76px]">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500 flex items-center lg:justify-end gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        <span>{isResolved ? 'Duration' : 'Elapsed'}</span>
                      </div>
                      <div
                        data-testid="incident-duration"
                        className="font-mono tabular-nums text-sm font-semibold text-zinc-100"
                      >
                        {durationText}
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectIncident?.(incident);
                    }}
                  >
                    Runbook
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

export default IncidentList;
