import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';

const INITIAL_FORM = {
  name: '',
  url: '',
  method: 'GET',
  intervalSeconds: '60',
  timeoutMs: '5000',
  expectedStatus: '200',
  degradedThresholdMs: '1500',
  isActive: true,
};

function buildFormState(monitor) {
  if (!monitor) return { ...INITIAL_FORM };
  return {
    name: monitor.name ?? '',
    url: monitor.url ?? '',
    method: monitor.method === 'HEAD' ? 'HEAD' : 'GET',
    intervalSeconds: String(monitor.intervalSeconds ?? 60),
    timeoutMs: String(monitor.timeoutMs ?? 5000),
    expectedStatus: String(monitor.expectedStatus ?? 200),
    degradedThresholdMs: String(monitor.degradedThresholdMs ?? 1500),
    isActive: monitor.isActive !== undefined ? Boolean(monitor.isActive) : true,
  };
}

function isValidHttpUrl(raw) {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function MonitorFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialMonitor = null,
}) {
  const isEdit = Boolean(initialMonitor?._id);
  const formId = useId();
  const submittingRef = useRef(false);

  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setForm(buildFormState(initialMonitor));
    setFormError('');
    setFieldErrors({});
  }, [isOpen, initialMonitor?._id]);

  const handleFieldChange = (field) => (e) => {
    const value =
      e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) {
      setFormError('');
    }
  };

  const validateClient = () => {
    const errors = {};
    const trimmedName = form.name.trim();
    const trimmedUrl = form.url.trim();

    if (!trimmedName) {
      errors.name = 'Monitor name is required.';
    } else if (trimmedName.length > 100) {
      errors.name = 'Monitor name must be 100 characters or fewer.';
    }

    if (!trimmedUrl) {
      errors.url = 'Target URL is required.';
    } else if (!isValidHttpUrl(trimmedUrl)) {
      errors.url = 'Enter a valid http:// or https:// URL.';
    }

    const intervalNum = Number(form.intervalSeconds);
    if (![30, 60, 300].includes(intervalNum)) {
      errors.intervalSeconds = 'Interval must be 30, 60, or 300 seconds.';
    }

    const timeoutNum = Number(form.timeoutMs);
    if (!Number.isInteger(timeoutNum) || timeoutNum < 1000 || timeoutNum > 15000) {
      errors.timeoutMs = 'Timeout must be between 1000 and 15000 ms.';
    }

    const expectedNum = Number(form.expectedStatus);
    if (!Number.isInteger(expectedNum) || expectedNum < 100 || expectedNum > 599) {
      errors.expectedStatus = 'Expected status must be between 100 and 599.';
    }

    const thresholdNum = Number(form.degradedThresholdMs);
    if (!Number.isFinite(thresholdNum) || thresholdNum < 50) {
      errors.degradedThresholdMs = 'Degraded threshold must be at least 50 ms.';
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please correct the highlighted fields.');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    const payload = {
      name: form.name.trim(),
      url: form.url.trim(),
      method: form.method === 'HEAD' ? 'HEAD' : 'GET',
      intervalSeconds: Number(form.intervalSeconds),
      timeoutMs: Number(form.timeoutMs),
      expectedStatus: Number(form.expectedStatus),
      degradedThresholdMs: Math.round(Number(form.degradedThresholdMs)),
      isActive: Boolean(form.isActive),
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      const nextErrors = {};
      if (Array.isArray(err?.details)) {
        for (const item of err.details) {
          const key = item?.path || item?.field;
          if (key && item?.message && !nextErrors[key]) {
            nextErrors[key] = item.message;
          }
        }
      }
      if (err?.code === 'UNSAFE_URL' && !nextErrors.url) {
        nextErrors.url = err.message || 'Target URL is blocked by SSRF security policy.';
      }
      setFieldErrors(nextErrors);
      setFormError(err?.message || 'Failed to save monitor.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const inputBaseClass =
    'w-full bg-[#09090B] border rounded-lg px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6366F1]/50 focus:border-[#6366F1] disabled:opacity-60';

  const fieldBorder = (field) =>
    fieldErrors[field] ? 'border-rose-500/60' : 'border-[#27272A]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => !submitting && onClose?.()}
      title={isEdit ? 'Edit Monitor' : 'Create Monitor'}
      description={
        isEdit
          ? 'Update endpoint probe settings and alerting thresholds.'
          : 'Configure a new HTTP/HTTPS endpoint for automated 30s health probes.'
      }
      size="lg"
      closeOnBackdrop={!submitting}
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="primary"
            loading={submitting}
            disabled={submitting}
          >
            {isEdit ? 'Save Changes' : 'Create Monitor'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
        {formError && (
          <div
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-start gap-2"
          >
            <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div>
          <label
            htmlFor={`${formId}-name`}
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Monitor Name
          </label>
          <input
            id={`${formId}-name`}
            name="name"
            type="text"
            required
            maxLength={100}
            disabled={submitting}
            value={form.name}
            onChange={handleFieldChange('name')}
            placeholder="e.g. Payments Checkout API"
            className={`${inputBaseClass} ${fieldBorder('name')}`}
          />
          {fieldErrors.name && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${formId}-url`}
            className="block text-xs font-medium text-zinc-300 mb-1.5"
          >
            Target URL
          </label>
          <input
            id={`${formId}-url`}
            name="url"
            type="url"
            required
            disabled={submitting}
            value={form.url}
            onChange={handleFieldChange('url')}
            placeholder="https://api.example.com/health"
            className={`${inputBaseClass} font-mono ${fieldBorder('url')}`}
          />
          {fieldErrors.url && (
            <p className="mt-1 text-xs text-rose-400">{fieldErrors.url}</p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor={`${formId}-method`}
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              HTTP Method
            </label>
            <select
              id={`${formId}-method`}
              name="method"
              disabled={submitting}
              value={form.method}
              onChange={handleFieldChange('method')}
              className={`${inputBaseClass} font-mono ${fieldBorder('method')}`}
            >
              <option value="GET">GET</option>
              <option value="HEAD">HEAD</option>
            </select>
          </div>

          <div>
            <label
              htmlFor={`${formId}-interval`}
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Check Interval
            </label>
            <select
              id={`${formId}-interval`}
              name="intervalSeconds"
              disabled={submitting}
              value={form.intervalSeconds}
              onChange={handleFieldChange('intervalSeconds')}
              className={`${inputBaseClass} font-mono tabular-nums ${fieldBorder('intervalSeconds')}`}
            >
              <option value="30">30 seconds</option>
              <option value="60">60 seconds</option>
              <option value="300">300 seconds (5m)</option>
            </select>
            {fieldErrors.intervalSeconds && (
              <p className="mt-1 text-xs text-rose-400">
                {fieldErrors.intervalSeconds}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor={`${formId}-timeout`}
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Timeout (ms)
            </label>
            <input
              id={`${formId}-timeout`}
              name="timeoutMs"
              type="number"
              min={1000}
              max={15000}
              step={100}
              disabled={submitting}
              value={form.timeoutMs}
              onChange={handleFieldChange('timeoutMs')}
              className={`${inputBaseClass} font-mono tabular-nums ${fieldBorder('timeoutMs')}`}
            />
            {fieldErrors.timeoutMs && (
              <p className="mt-1 text-xs text-rose-400">{fieldErrors.timeoutMs}</p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${formId}-expectedStatus`}
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Expected Status
            </label>
            <input
              id={`${formId}-expectedStatus`}
              name="expectedStatus"
              type="number"
              min={100}
              max={599}
              disabled={submitting}
              value={form.expectedStatus}
              onChange={handleFieldChange('expectedStatus')}
              className={`${inputBaseClass} font-mono tabular-nums ${fieldBorder('expectedStatus')}`}
            />
            {fieldErrors.expectedStatus && (
              <p className="mt-1 text-xs text-rose-400">
                {fieldErrors.expectedStatus}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${formId}-degradedThreshold`}
              className="block text-xs font-medium text-zinc-300 mb-1.5"
            >
              Degraded Threshold (ms)
            </label>
            <input
              id={`${formId}-degradedThreshold`}
              name="degradedThresholdMs"
              type="number"
              min={50}
              step={50}
              disabled={submitting}
              value={form.degradedThresholdMs}
              onChange={handleFieldChange('degradedThresholdMs')}
              className={`${inputBaseClass} font-mono tabular-nums ${fieldBorder('degradedThresholdMs')}`}
            />
            {fieldErrors.degradedThresholdMs && (
              <p className="mt-1 text-xs text-rose-400">
                {fieldErrors.degradedThresholdMs}
              </p>
            )}
          </div>
        </div>

        <label
          htmlFor={`${formId}-isActive`}
          className="flex items-center gap-2.5 pt-1 cursor-pointer select-none"
        >
          <input
            id={`${formId}-isActive`}
            name="isActive"
            type="checkbox"
            disabled={submitting}
            checked={form.isActive}
            onChange={handleFieldChange('isActive')}
            className="h-4 w-4 rounded border-[#27272A] bg-[#09090B] text-[#6366F1] focus:ring-[#6366F1]"
          />
          <span className="text-xs text-zinc-300">
            Active monitoring (include in automated 30s probe schedule)
          </span>
        </label>
      </form>
    </Modal>
  );
}

export default MonitorFormModal;
