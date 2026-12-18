import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Gauge } from 'lucide-react';
import Card from '../ui/Card';
import { SkeletonCard } from '../ui/Skeleton';
import { formatLatency, formatUptime } from '../../utils/formatters';

export function KpiSummaryGrid({ kpis, loading = false }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <SkeletonCard key={idx} />
        ))}
      </div>
    );
  }

  const totalMonitors = kpis?.totalMonitors ?? 0;
  const upCount = kpis?.upCount ?? 0;
  const avgUptime24h = kpis?.avgUptime24h ?? null;
  const avgLatency24h = kpis?.avgLatency24h ?? null;
  const openIncidents = kpis?.openIncidents ?? 0;

  const hasOpenIncidents = openIncidents > 0;
  const hasUptime = typeof avgUptime24h === 'number' && Number.isFinite(avgUptime24h);

  const cards = [
    {
      key: 'total-monitors',
      title: 'Total Monitors',
      value: String(totalMonitors),
      subtext: `${upCount} operational`,
      valueClass: 'text-zinc-100',
      icon: Activity,
      iconWrapClass: 'bg-[#6366F1]/10 text-indigo-400 border border-[#6366F1]/25',
    },
    {
      key: 'avg-uptime',
      title: '24h Avg Uptime',
      value: formatUptime(avgUptime24h),
      subtext: 'Trailing 24h availability',
      valueClass: hasUptime ? 'text-emerald-400' : 'text-zinc-100',
      icon: CheckCircle2,
      iconWrapClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25',
    },
    {
      key: 'avg-latency',
      title: '24h Avg Latency',
      value: formatLatency(avgLatency24h),
      subtext: 'Mean probe response',
      valueClass: 'text-zinc-100',
      icon: Gauge,
      iconWrapClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/25',
    },
    {
      key: 'open-incidents',
      title: 'Open Incidents',
      value: String(openIncidents),
      subtext: hasOpenIncidents
        ? 'Active alerts requiring triage'
        : 'All systems nominal',
      valueClass: hasOpenIncidents ? 'text-rose-400' : 'text-zinc-100',
      icon: AlertTriangle,
      iconWrapClass: hasOpenIncidents
        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/25'
        : 'bg-zinc-800/80 text-zinc-400 border border-zinc-700/80',
    },
  ];

  return (
    <div
      data-testid="kpi-summary-grid"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {cards.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.key} padding="md" hoverable>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-zinc-400 truncate">
                  {item.title}
                </p>
                <p
                  className={`mt-2 text-2xl font-semibold font-mono tabular-nums tracking-tight ${item.valueClass}`}
                >
                  {item.value}
                </p>
                <p className="mt-1.5 text-xs font-mono tabular-nums text-zinc-400 truncate">
                  {item.subtext}
                </p>
              </div>
              <div
                className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${item.iconWrapClass}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export default KpiSummaryGrid;
