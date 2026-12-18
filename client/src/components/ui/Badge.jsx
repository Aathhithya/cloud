import React from 'react';

const STATUS_STYLES = {
  UP: {
    pill: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-400',
    ping: 'bg-emerald-400',
    defaultPulse: true,
  },
  SUCCESS: {
    pill: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25',
    dot: 'bg-emerald-400',
    ping: 'bg-emerald-400',
    defaultPulse: true,
  },
  DEGRADED: {
    pill: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    defaultPulse: true,
  },
  WARNING: {
    pill: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    defaultPulse: true,
  },
  DOWN: {
    pill: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    defaultPulse: true,
  },
  OPEN: {
    pill: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    defaultPulse: true,
  },
  DANGER: {
    pill: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    defaultPulse: true,
  },
  INVESTIGATING: {
    pill: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    dot: 'bg-indigo-400',
    ping: 'bg-indigo-400',
    defaultPulse: true,
  },
  INFO: {
    pill: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    dot: 'bg-indigo-400',
    ping: 'bg-indigo-400',
    defaultPulse: false,
  },
  PAUSED: {
    pill: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/80',
    dot: 'bg-zinc-500',
    ping: 'bg-zinc-500',
    defaultPulse: false,
  },
  RESOLVED: {
    pill: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/80',
    dot: 'bg-zinc-500',
    ping: 'bg-zinc-500',
    defaultPulse: false,
  },
  PENDING: {
    pill: 'bg-zinc-800/60 text-zinc-300 border-zinc-700/80',
    dot: 'bg-zinc-400',
    ping: 'bg-zinc-400',
    defaultPulse: false,
  },
  CRITICAL: {
    pill: 'bg-rose-500/10 text-rose-400 border-rose-500/25',
    dot: 'bg-rose-400',
    ping: 'bg-rose-400',
    defaultPulse: false,
  },
  HIGH: {
    pill: 'bg-amber-500/10 text-amber-400 border-amber-500/25',
    dot: 'bg-amber-400',
    ping: 'bg-amber-400',
    defaultPulse: false,
  },
  MEDIUM: {
    pill: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/25',
    dot: 'bg-indigo-400',
    ping: 'bg-indigo-400',
    defaultPulse: false,
  },
  LOW: {
    pill: 'bg-zinc-800/80 text-zinc-400 border-zinc-700/80',
    dot: 'bg-zinc-400',
    ping: 'bg-zinc-400',
    defaultPulse: false,
  },
  NEUTRAL: {
    pill: 'bg-zinc-800/80 text-zinc-300 border-zinc-700/80',
    dot: 'bg-zinc-400',
    ping: 'bg-zinc-400',
    defaultPulse: false,
  },
};

const SIZE_CLASSES = {
  sm: 'px-2 py-0.5 text-[11px] gap-1.5',
  md: 'px-2.5 py-0.5 text-xs gap-1.5',
};

export function Badge({
  status,
  variant,
  pulse,
  dot = true,
  size = 'md',
  className = '',
  children,
  ...rest
}) {
  const key = String(status || variant || 'NEUTRAL').toUpperCase();
  const style = STATUS_STYLES[key] || STATUS_STYLES.NEUTRAL;
  const shouldPulse = typeof pulse === 'boolean' ? pulse : style.defaultPulse;

  return (
    <span
      className={[
        'inline-flex items-center rounded-full border font-mono font-medium uppercase tracking-wide whitespace-nowrap',
        style.pill,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {dot && (
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          {shouldPulse && (
            <span
              className={`animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full opacity-75 ${style.ping}`}
            />
          )}
          <span className={`relative inline-flex rounded-full h-2 w-2 ${style.dot}`} />
        </span>
      )}
      <span>{children ?? status ?? variant ?? 'UNKNOWN'}</span>
    </span>
  );
}

export default Badge;
