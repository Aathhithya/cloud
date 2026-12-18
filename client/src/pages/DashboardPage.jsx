import React, { useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMonitors } from '../hooks/useMonitors';
import { KpiSummaryGrid } from '../components/monitors/KpiSummaryGrid';
import { MonitorTable } from '../components/monitors/MonitorTable';
import { MonitorFormModal } from '../components/monitors/MonitorFormModal';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { formatLatency } from '../utils/formatters';

const STATUS_FILTERS = ['ALL', 'UP', 'DEGRADED', 'DOWN', 'PAUSED'];

function formatPingToastMessage(monitorName, checkLog) {
  const codeText =
    typeof checkLog?.statusCode === 'number' ? `HTTP ${checkLog.statusCode}` : 'No status';
  const latencyText = formatLatency(checkLog?.latencyMs);
  return `${monitorName}: ${checkLog?.status || 'CHECKED'} • ${codeText} • ${latencyText}`;
}

export function DashboardPage() {
  const {
    monitors,
    kpis,
    loading,
    refreshing,
    error,
    filters,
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
  } = useMonitors();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMonitor, setEditingMonitor] = useState(null);
  const [monitorToDelete, setMonitorToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const hasActiveFilters = Boolean(
    (filters?.search && filters.search.trim().length > 0) ||
      (filters?.status && filters.status !== 'ALL')
  );

  const handleOpenCreate = () => {
    setEditingMonitor(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingMonitor(null);
  };

  const handleFormSubmit = async (payload) => {
    if (editingMonitor?._id) {
      await updateMonitor(editingMonitor._id, payload);
      toast.success(`Updated "${payload.name}"`);
    } else {
      await createMonitor(payload);
      toast.success(`Created monitor "${payload.name}"`);
    }
  };

  const handlePing = async (monitor) => {
    if (!monitor?._id) return;
    try {
      const result = await pingNow(monitor._id);
      if (!result) return;
      const checkLog = result.checkLog || result.log || {};
      const msg = formatPingToastMessage(monitor.name, checkLog);

      if (checkLog.status === 'DOWN') {
        toast.error(
          checkLog.errorMessage ? `${msg} (${checkLog.errorMessage})` : msg
        );
      } else if (checkLog.status === 'DEGRADED') {
        toast(msg, { icon: '⚠️' });
      } else {
        toast.success(msg);
      }
    } catch (err) {
      toast.error(err?.message || `Failed to ping "${monitor.name}"`);
    }
  };

  const handleToggleActive = async (monitor) => {
    if (!monitor?._id) return;
    const wasActive = monitor.isActive;
    try {
      const updated = await toggleMonitorActive(monitor);
      if (!updated) return;
      toast.success(
        wasActive
          ? `Paused "${monitor.name}"`
          : `Resumed "${monitor.name}"`
      );
    } catch (err) {
      toast.error(err?.message || `Failed to update "${monitor.name}"`);
    }
  };

  const handleConfirmDelete = async () => {
    if (!monitorToDelete?._id) return;
    setDeleting(true);
    try {
      await deleteMonitor(monitorToDelete._id);
      toast.success(`Deleted "${monitorToDelete.name}"`);
      setMonitorToDelete(null);
    } catch (err) {
      toast.error(err?.message || `Failed to delete "${monitorToDelete.name}"`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-100 tracking-tight">
            Monitors
          </h1>
          <p className="text-sm text-zinc-400 mt-0.5">
            Real-time HTTP/HTTPS availability, latency telemetry, and incident health.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={() => refetch({ silent: false })}
            loading={refreshing}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={handleOpenCreate}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            New Monitor
          </Button>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <KpiSummaryGrid kpis={kpis} loading={loading} />

      {/* Error Banner */}
      {error && (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3"
        >
          <div className="flex items-center gap-2.5 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => refetch({ silent: false })}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Search & Status Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search
            className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search monitors by name or URL..."
            aria-label="Search monitors"
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#111114] border border-[#27272A] text-sm text-zinc-100 placeholder:text-zinc-500 hover:border-zinc-700 focus:outline-none focus:border-[#6366F1] focus:ring-2 focus:ring-[#6366F1]/25 transition-colors"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Filter monitors by status"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#111114] border border-[#27272A]"
        >
          {STATUS_FILTERS.map((statusKey) => {
            const active = filters.status === statusKey;
            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => setStatus(statusKey)}
                aria-pressed={active}
                className={[
                  'px-2.5 py-1 rounded-md text-xs font-mono font-medium uppercase tracking-wide transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]',
                  active
                    ? 'bg-[#6366F1] text-white shadow-sm shadow-indigo-500/20'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70',
                ].join(' ')}
              >
                {statusKey}
              </button>
            );
          })}
        </div>
      </div>

      {/* Monitors Table */}
      <MonitorTable
        monitors={monitors}
        loading={loading}
        pingingIds={pingingIds}
        togglingIds={togglingIds}
        hasActiveFilters={hasActiveFilters}
        onPing={handlePing}
        onToggleActive={handleToggleActive}
        onDelete={setMonitorToDelete}
        onCreateClick={handleOpenCreate}
        onClearFilters={clearFilters}
      />

      {/* Create / Edit Monitor Modal */}
      <MonitorFormModal
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        onSubmit={handleFormSubmit}
        monitor={editingMonitor}
      />

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(monitorToDelete)}
        onClose={deleting ? undefined : () => setMonitorToDelete(null)}
        title="Delete Monitor"
        description="This action cannot be undone."
        size="sm"
        closeOnBackdrop={!deleting}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setMonitorToDelete(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleting}
              onClick={handleConfirmDelete}
              leftIcon={<Trash2 className="h-4 w-4" />}
            >
              Delete Monitor
            </Button>
          </>
        }
      >
        <p className="text-sm text-zinc-300 leading-relaxed">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-zinc-100">
            {monitorToDelete?.name}
          </span>
          ? All associated check logs and incident history for this endpoint will be
          permanently removed.
        </p>
        {monitorToDelete?.url && (
          <div className="mt-3 rounded-lg border border-[#27272A] bg-[#09090B] px-3 py-2 text-xs font-mono text-zinc-400 break-all">
            {monitorToDelete.url}
          </div>
        )}
      </Modal>
    </div>
  );
}

export default DashboardPage;
