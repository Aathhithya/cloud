import React, { useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from '../components/ui/Button';
import IncidentList from '../components/incidents/IncidentList';
import IncidentDrawer from '../components/incidents/IncidentDrawer';
import { useIncidents } from '../hooks/useIncidents';

const FILTER_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'OPEN', label: 'Open' },
  { key: 'INVESTIGATING', label: 'Investigating' },
  { key: 'RESOLVED', label: 'Resolved' },
];

export function IncidentsPage() {
  const [activeTab, setActiveTab] = useState('ALL');
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);

  const {
    incidents,
    counts,
    loading,
    refreshing,
    error,
    updatingId,
    refresh,
    updateIncident,
  } = useIncidents({
    status: 'ALL',
    autoFetch: true,
    pollIntervalMs: 30000,
  });

  const filteredIncidents = useMemo(() => {
    if (activeTab === 'ALL') return incidents;
    return incidents.filter((item) => item.status === activeTab);
  }, [incidents, activeTab]);

  const selectedIncident = useMemo(() => {
    if (!selectedIncidentId) return null;
    return incidents.find((item) => item._id === selectedIncidentId) || null;
  }, [incidents, selectedIncidentId]);

  const handleSelectIncident = (incident) => {
    setSelectedIncidentId(incident?._id || null);
  };

  const handleCloseDrawer = () => {
    setSelectedIncidentId(null);
  };

  const handleSaveIncident = async (id, payload) => {
    return updateIncident(id, payload);
  };

  const emptyMessage = useMemo(() => {
    if (activeTab === 'ALL') {
      return {
        title: 'No incidents recorded',
        description:
          'All monitored services are operating normally. Incidents will appear here automatically if a probe fails.',
      };
    }
    return {
      title: `No ${activeTab.toLowerCase()} incidents`,
      description: `There are currently no incidents matching the ${activeTab} filter.`,
    };
  }, [activeTab]);

  return (
    <div className="space-y-6">
      {/* Toolbar: Status Tabs + Refresh */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter incidents by status"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111114] border border-[#27272A] overflow-x-auto max-w-full"
        >
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.key;
            const count = counts[tab.key] ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={[
                  'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]',
                  active
                    ? 'bg-[#6366F1]/15 text-indigo-300 border border-[#6366F1]/30'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/70 border border-transparent',
                ].join(' ')}
              >
                <span>{tab.label}</span>
                <span
                  className={[
                    'px-1.5 py-0.5 rounded-full text-[11px] font-mono tabular-nums',
                    active
                      ? 'bg-[#6366F1]/25 text-indigo-200'
                      : 'bg-zinc-800/80 text-zinc-400',
                  ].join(' ')}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => refresh()}
          disabled={loading || refreshing}
          leftIcon={
            <RefreshCw
              className={['h-3.5 w-3.5', refreshing ? 'animate-spin' : '']
                .filter(Boolean)
                .join(' ')}
            />
          }
          className="self-start sm:self-auto"
        >
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="bg-rose-500/10 border border-rose-500/25 rounded-xl px-4 py-3 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-300 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{error}</span>
          </div>
          <Button variant="danger" size="sm" onClick={() => refresh()}>
            Retry
          </Button>
        </div>
      )}

      {/* Incidents List */}
      <IncidentList
        incidents={filteredIncidents}
        loading={loading}
        selectedId={selectedIncidentId}
        onSelect={handleSelectIncident}
        emptyTitle={emptyMessage.title}
        emptyDescription={emptyMessage.description}
        emptyAction={
          activeTab !== 'ALL' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setActiveTab('ALL')}
            >
              Show all incidents
            </Button>
          ) : null
        }
      />

      {/* Slide-over Drawer */}
      <IncidentDrawer
        incident={selectedIncident}
        isOpen={Boolean(selectedIncident)}
        onClose={handleCloseDrawer}
        onSave={handleSaveIncident}
        saving={Boolean(selectedIncident && updatingId === selectedIncident._id)}
      />
    </div>
  );
}

export default IncidentsPage;
