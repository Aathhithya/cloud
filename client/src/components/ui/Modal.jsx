import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function Modal({
  isOpen,
  open,
  onClose,
  title,
  description,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  showCloseButton = true,
  className = '',
  children,
}) {
  const visible = Boolean(isOpen ?? open);
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef(null);
  const backdropRef = useRef(null);
  const mouseDownOnBackdropRef = useRef(false);
  const previousActiveRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!visible) return undefined;

    previousActiveRef.current = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      if (panelRef.current) {
        const firstFocusable = panelRef.current.querySelector(FOCUSABLE_SELECTOR);
        if (firstFocusable instanceof HTMLElement) {
          firstFocusable.focus();
        } else {
          panelRef.current.focus();
        }
      }
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
        ).filter((el) => el instanceof HTMLElement && el.offsetParent !== null);

        if (focusables.length === 0) {
          e.preventDefault();
          if (document.activeElement !== panelRef.current) {
            panelRef.current.focus();
          }
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const activeEl = document.activeElement;
        const isOutsidePanel = !panelRef.current.contains(activeEl);

        if (e.shiftKey) {
          if (
            isOutsidePanel ||
            activeEl === panelRef.current ||
            activeEl === first
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          isOutsidePanel ||
          activeEl === panelRef.current ||
          activeEl === last
        ) {
          e.preventDefault();
          first.focus();
        }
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

  const handleBackdropMouseDown = (e) => {
    mouseDownOnBackdropRef.current = e.target === backdropRef.current;
  };

  const handleBackdropClick = (e) => {
    if (
      closeOnBackdrop &&
      mouseDownOnBackdropRef.current &&
      e.target === backdropRef.current
    ) {
      onClose?.();
    }
    mouseDownOnBackdropRef.current = false;
  };

  return createPortal(
    <div
      ref={backdropRef}
      onMouseDown={handleBackdropMouseDown}
      onClick={handleBackdropClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={[
          'w-full bg-[#111114] border border-[#27272A] rounded-xl shadow-2xl shadow-black/60',
          'max-h-[90vh] flex flex-col overflow-hidden focus:outline-none',
          SIZE_CLASSES[size] || SIZE_CLASSES.md,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {(title || showCloseButton) && (
          <div className="px-6 py-4 border-b border-[#27272A] flex items-start justify-between gap-4 shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 id={titleId} className="text-base font-semibold text-zinc-100">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descId} className="text-xs text-zinc-400 mt-1">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-[#27272A] bg-zinc-950/40 flex items-center justify-end gap-3 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default Modal;
