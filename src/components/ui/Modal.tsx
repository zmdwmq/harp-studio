import React from 'react';
import { X } from 'lucide-react';
import { cn } from './cn';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  size?: ModalSize;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<ModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  headerExtra,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  closeOnEscape = true,
  className,
  bodyClassName,
  children,
}) => {
  const titleId = React.useId();

  React.useEffect(() => {
    if (!open || !closeOnEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, closeOnEscape, onClose]);

  if (!open) return null;

  return (
    <div
      className="hs-titlebar-no-drag hs-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-hs-backdrop p-4 pt-10 backdrop-blur-md"
      onClick={closeOnBackdrop ? onClose : undefined}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          'hs-modal-in flex max-h-[85vh] w-full flex-col overflow-hidden rounded-hs-modal border border-hs-border-strong bg-hs-panel shadow-hs-modal',
          SIZE_CLASSES[size],
          className,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || icon || headerExtra) && (
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hs-border px-5 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              {icon && <span className="shrink-0">{icon}</span>}
              <div className="min-w-0">
                {title && <h2 id={titleId} className="truncate text-hs-lg font-bold text-hs-text">{title}</h2>}
                {subtitle && <p className="truncate text-hs-xs text-hs-muted">{subtitle}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerExtra}
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={onClose}
                className="rounded-hs-control p-1 text-hs-muted transition duration-hs-fast hover:bg-hs-hover hover:text-hs-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div className={cn('flex-1 overflow-y-auto p-5', bodyClassName)}>{children}</div>

        {footer && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-hs-border px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
