import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-[#6366F1] hover:bg-indigo-500 active:bg-indigo-600 text-white border border-indigo-500/50 shadow-sm shadow-indigo-500/20 focus-visible:ring-[#6366F1]',
  secondary:
    'bg-[#18181B] hover:bg-zinc-800 active:bg-zinc-800/80 text-zinc-100 border border-[#27272A] hover:border-zinc-700 focus-visible:ring-zinc-500',
  ghost:
    'bg-transparent hover:bg-zinc-800/70 active:bg-zinc-800 text-zinc-300 hover:text-zinc-100 border border-transparent focus-visible:ring-zinc-500',
  danger:
    'bg-rose-500/10 hover:bg-rose-500/20 active:bg-rose-500/25 text-rose-400 hover:text-rose-300 border border-rose-500/30 focus-visible:ring-rose-500',
};

const SIZE_CLASSES = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-md',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-10 px-5 text-sm gap-2 rounded-lg',
};

export const Button = forwardRef(function Button(
  {
    variant = 'primary',
    size = 'md',
    type = 'button',
    loading = false,
    disabled = false,
    leftIcon = null,
    rightIcon = null,
    fullWidth = false,
    className = '',
    children,
    ...rest
  },
  ref
) {
  const isDisabled = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex items-center justify-center font-medium transition-colors duration-150 select-none whitespace-nowrap',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
        SIZE_CLASSES[size] || SIZE_CLASSES.md,
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
      ) : leftIcon ? (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {leftIcon}
        </span>
      ) : null}
      {children}
      {!loading && rightIcon ? (
        <span className="inline-flex shrink-0" aria-hidden="true">
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
});

export default Button;
