import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle,
  Clock,
  ExternalLink,
  Save,
  X,
} from 'lucide-react';
import incidentApi from '../../api/incidentApi';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import {
  formatDuration,
  formatElapsedSince,
  formatRelativeTime,
  formatTimestamp,
} from '../../utils/formatters';

const STATUS_OPTIONS = ['OPEN', 'INVESTIGATING', 'RESOLVED'];
const SEVERITY_OPTIONS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const MAX_NOTES_LENGTH = 5000;

export function IncidentDrawer({
  incident,
  isOpen,
  onClose,
  onSave,
  monitorFallback = null,
}) {
  const visible = Boolean(incident && (isOpen ?? true));
  const titleId = useId();
  const panelRef = useRef(null);
  const backdropRef = useRef(null);
  const closeButtonRef = useRef(null);
  const mouseDownOnBackdropRef = useRef(false);
  const previousActiveRef = useRef(null);
  const savingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [status, setStatus] = useState('OPEN');
  const [severity, setSeverity] = useState('CRITICAL');
  const [runbookNotes, setRunbookNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [, setTick] = useState(0);

  // Sync local form state when opening or switching incident
  useEffect(() => {
    if (!visible || !incident?._id) return;
    setStatus(incident.status || 'OPEN');
    setSeverity(incident.severity || 'CRITICAL');
    setRunbookNotes(incident.runbookNotes ?? '');
    setSaveError('');
  }, [visible, incident?._id]);

  // Live elapsed counter when viewing an active incident
  useEffect(() => {
    if (!visible || !incident || incident.status === 'RESOLVED') return undefined;
    const timer = window.setInterval(() => {
      setTick((t) => (t + 1) % 1000000);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [visible, incident?.status]);

  // Body scroll lock, Escape handling, and focus restoration
  useEffect(() => {
    if (!visible) return undefined;

    previousActiveRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      if (closeButtonRef.current instanceof HTMLElement) {
        closeButtonRef.current.focus();
      } else {
        panelRef.current?.focus();
      }
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !savingRef.current) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      if (previousActiveRef.current instanceof HTMLElement) {
        previousActiveRef.current.focus();
      }
    };
  }, [visible]);

  if (!visible || typeof document === 'undefined') {
    return null;
  }

  const monitorRef =
    incident.monitorId && typeof incident.monitorId === 'object'
      ? incident.monitorId
      : monitorFallback;
  const monitorId =
    monitorRef?._id ||
    (typeof incident.monitorId === 'string' ? incident.monitorId : null);
  const monitorName = monitorRef?.name || 'Monitor';
  const monitorUrl = monitorRef?.url || '';

  const isResolved = incident.status === 'RESOLVED';
  const durationText =
    isResolved && typeof incident.durationSeconds === 'number'
      ? formatDuration(incident.durationSeconds)
      : formatElapsedSince(incident.startedAt, incident.resolvedAt);

  const isDirty =
    status !== incident.status ||
    severity !== incident.severity ||
    runbookNotes !== (incident.runbookNotes ?? '');

  const handleBackdropMouseDown = (e) => {
    mouseDownOnBackdropRef.current = e.target === backdropRef.current;
  };

  const handleBackdropClick = (e) => {
    if (
      !saving &&
      mouseDownOnBackdropRef.current &&
      e.target === backdropRef.current
    ) {
      onClose?.();
    }
    mouseDownOnBackdropRef.current = false;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savingRef.current) return;

    if (runbookNotes.length > MAX_NOTES_LENGTH) {
      const msg = `Runbook notes must be at most ${MAX_NOTES_LENGTH} characters.`;
      setSaveError(msg);
      toast.error(msg, { id: 'incident-save-error' });
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError('');

    const payload = {
      status,
      severity,
      runbookNotes,
    };

    try {
      if (onSave) {
        await onSave(incident._id, payload);
      } else {
        await incidentApi.updateIncident(incident._id, payload);
      }
      toast.success('Incident runbook saved', { id: 'incident-save-success' });
    } catch (err) {
      const msg =
        err?.message || 'Unable to update incident. Your edits have been preserved.';
      setSaveError(msg);
      toast.error(msg, { id: 'incident-save-error' });
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return createPortal(
    <div
      ref={backdropRef}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      data-testid="incident-drawer-backdrop"
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
    >
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid="incident-drawer"
        className="w-full max-w-lg h-full bg-[#111114] border-l border-[#27272A] shadow-2xl shadow-black/70 flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#27272A] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge status={incident.status} size="sm" />
              <Badge status={incident.severity} dot={false} size="sm" />
            </div>
            <h2
              id={titleId}
              className="text-base font-semibold text-zinc-100 truncate"
            >
              {monitorName}
            </h2>
            {monitorUrl && (
              <p className="font-mono text-xs text-zinc-400 truncate">
                {monitorUrl}
              </p>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={() => !saving && onClose?.()}
            disabled={saving}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Drawer Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 flex flex-col min-h-0 overflow-hidden"
        >
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Telemetry & Error Summary Box */}
            <div className="rounded-xl bg-[#09090B] border border-[#27272A] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500">
                  Failure Summary
                </span>
                {monitorId && (
                  <Link
                    to={`/monitors/${monitorId}`}
                    onClick={() => onClose?.()}
                    className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    <span>View Monitor</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                )}
              </div>

              <p className="font-mono text-xs text-rose-300 break-words">
                {incident.errorSummary || 'Service probe failed'}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#27272A]">
                <div>
                  <div className="text-[11px] text-zinc-500">Failure Count</div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-zinc-100 mt-0.5">
                    {incident.failureCount ?? 1}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500 flex items-center gap-1">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    <span>{isResolved ? 'Duration' : 'Live Elapsed'}</span>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-semibold text-zinc-100 mt-0.5">
                    {durationText}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">Started At</div>
                  <div
                    title={formatRelativeTime(incident.startedAt)}
                    className="font-mono tabular-nums text-xs text-zinc-300 mt-0.5"
                  >
                    {formatTimestamp(incident.startedAt)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-zinc-500">Resolved At</div>
                  <div className="font-mono tabular-nums text-xs text-zinc-300 mt-0.5">
                    {incident.resolvedAt ? formatTimestamp(incident.resolvedAt) : 'Active'}
                  </div>
                </div>
              </div>
            </div>

            {saveError && (
              <div
                role="alert"
                data-testid="incident-save-error"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{saveError}</span>
              </div>
            )}

            {/* Status & Severity Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="incident-status"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Incident Status
                </label>
                <select
                  id="incident-status"
                  name="status"
                  value={status}
                  disabled={saving}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    if (saveError) setSaveError('');
                  }}
                  className="w-full bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#6366F1]/50 focus:border-[#6366F1] disabled:opacity-60"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="incident-severity"
                  className="block text-xs font-medium text-zinc-300 mb-1.5"
                >
                  Severity
                </label>
                <select
                  id="incident-severity"
                  name="severity"
                  value={severity}
                  disabled={saving}
                  onChange={(e) => {
                    setSeverity(e.target.value);
                    if (saveError) setSaveError('');
                  }}
                  className="w-full bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#6366F1]/50 focus:border-[#6366F1] disabled:opacity-60"
                >
                  {SEVERITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {status === 'RESOLVED' && incident.status !== 'RESOLVED' && (
              <p className="text-xs text-zinc-400">
                Saving as <span className="font-mono text-zinc-200">RESOLVED</span>{' '}
                will automatically record the resolution timestamp and duration.
              </p>
            )}

            {/* Runbook Notes */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="incident-runbook"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Runbook Notes &amp; Triage Log
                </label>
                <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                  {runbookNotes.length} / {MAX_NOTES_LENGTH}
                </span>
              </div>
              <textarea
                id="incident-runbook"
                name="runbookNotes"
                rows={7}
                maxLength={MAX_NOTES_LENGTH}
                disabled={saving}
                value={runbookNotes}
                onChange={(e) => {
                  setRunbookNotes(e.target.value);
                  if (saveError) setSaveError('');
                }}
                placeholder="Document root cause, mitigation steps, rollback commands, or post-mortem notes..."
                className="w-full bg-[#09090B] border border-[#27272A] rounded-lg px-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#6366F1]/50 focus:border-[#6366F1] disabled:opacity-60 resize-y"
              />
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="px-6 py-4 border-t border-[#27272A] bg-zinc-950/40 flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs text-zinc-500">
              {isDirty ? 'Unsaved changes' : 'Up to date'}
            </span>
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                disabled={saving}
                onClick={() => onClose?.()}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={saving}
                disabled={saving}
                data-testid="incident-save-btn"
                leftIcon={<Save className="h-4 w-4" />}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </form>
      </aside>
    </div>,
    document.body
  );
}

export default IncidentDrawer;
