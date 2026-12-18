import React from 'react';

export function Skeleton({ className = 'h-4 w-full', ...rest }) {
  return (
    <div
      aria-hidden="true"
      className={['animate-pulse rounded-md bg-zinc-800/80', className]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    />
  );
}

export function SkeletonCard({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={[
        'bg-[#111114] border border-[#27272A] rounded-xl p-5 space-y-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-4 w-4 rounded-full" />
      </div>
      <Skeleton className="h-7 w-20" />
      <Skeleton className="h-3 w-32" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={[
        'bg-[#111114] border border-[#27272A] rounded-xl divide-y divide-[#27272A]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="px-5 py-3.5 flex items-center gap-4">
        <Skeleton className="h-3.5 w-28" />
        <Skeleton className="h-3.5 w-44 hidden sm:block" />
        <Skeleton className="h-3.5 w-16 ml-auto" />
      </div>
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1 min-w-0">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full shrink-0" />
          <Skeleton className="h-4 w-16 hidden md:block shrink-0" />
          <Skeleton className="h-8 w-20 rounded-md shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonText({ lines = 3, className = '' }) {
  const widths = ['w-full', 'w-5/6', 'w-2/3', 'w-4/5'];
  return (
    <div aria-hidden="true" className={['space-y-2.5', className].filter(Boolean).join(' ')}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton key={idx} className={`h-3.5 ${widths[idx % widths.length]}`} />
      ))}
    </div>
  );
}

export default Skeleton;
