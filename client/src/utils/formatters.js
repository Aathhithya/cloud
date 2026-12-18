export const statusColorMap = {
  UP: {
    label: 'UP',
    badgeClass: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dotClass: 'bg-emerald-400',
    hex: '#10B981',
  },
  DEGRADED: {
    label: 'DEGRADED',
    badgeClass: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dotClass: 'bg-amber-400',
    hex: '#F59E0B',
  },
  DOWN: {
    label: 'DOWN',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dotClass: 'bg-rose-400',
    hex: '#F43F5E',
  },
  PAUSED: {
    label: 'PAUSED',
    badgeClass: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/80',
    dotClass: 'bg-zinc-500',
    hex: '#71717A',
  },
  PENDING: {
    label: 'PENDING',
    badgeClass: 'bg-zinc-800/60 text-zinc-300 border-zinc-700/80',
    dotClass: 'bg-zinc-400',
    hex: '#A1A1AA',
  },
  OPEN: {
    label: 'OPEN',
    badgeClass: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dotClass: 'bg-rose-400',
    hex: '#F43F5E',
  },
  INVESTIGATING: {
    label: 'INVESTIGATING',
    badgeClass: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    dotClass: 'bg-indigo-400',
    hex: '#6366F1',
  },
  RESOLVED: {
    label: 'RESOLVED',
    badgeClass: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/80',
    dotClass: 'bg-zinc-500',
    hex: '#71717A',
  },
};

function parseNonNegativeNumber(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return num === 0 ? 0 : num;
}

export function formatLatency(ms) {
  const num = parseNonNegativeNumber(ms);
  if (num === null) return '—';
  return `${Math.round(num)} ms`;
}

export function formatUptime(pct) {
  const num = parseNonNegativeNumber(pct);
  if (num === null) return '—';
  return `${num.toFixed(2)}%`;
}

export function formatDuration(seconds) {
  const num = parseNonNegativeNumber(seconds);
  if (num === null) return '—';
  const total = Math.floor(num);
  if (total < 60) return `${total}s`;
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins < 60) return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hours < 24) return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function formatElapsedSince(startedAt, resolvedAt = null) {
  if (!startedAt) return '—';
  const start = new Date(startedAt).getTime();
  const end = resolvedAt ? new Date(resolvedAt).getTime() : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end)) return '—';
  return formatDuration(Math.max(0, Math.floor((end - start) / 1000)));
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return 'Never';
  const time = new Date(dateInput).getTime();
  if (Number.isNaN(time)) return '—';
  const diffSec = Math.floor((Date.now() - time) / 1000);
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay}d ago`;
}

export function formatTimestamp(dateInput) {
  if (!dateInput) return '—';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatChartTime(dateInput) {
  if (!dateInput) return '';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}
