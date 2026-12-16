import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from './cn';

export type ToastVariant = 'info' | 'success' | 'warning' | 'danger';

export interface ToastInput {
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends Required<ToastInput> {
  id: number;
}

interface ToastContextValue {
  showToast: (input: ToastInput | string) => number;
  dismissToast: (id: number) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<ToastVariant, { wrap: string; icon: React.ReactNode }> = {
  info: {
    wrap: 'border-hs-accent/40 bg-hs-panel text-hs-text',
    icon: <Info className="h-4 w-4 shrink-0 text-hs-accent" />,
  },
  success: {
    wrap: 'border-hs-good/40 bg-hs-panel text-hs-text',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-hs-good-fg" />,
  },
  warning: {
    wrap: 'border-hs-warn/40 bg-hs-panel text-hs-text',
    icon: <AlertTriangle className="h-4 w-4 shrink-0 text-hs-warn-fg" />,
  },
  danger: {
    wrap: 'border-hs-danger/40 bg-hs-panel text-hs-text',
    icon: <XCircle className="h-4 w-4 shrink-0 text-hs-danger-fg" />,
  },
};

/**
 * Global lightweight toast notification provider.
 */
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const idRef = React.useRef(1);
  const timersRef = React.useRef<Map<number, number>>(new Map());

  const dismissToast = React.useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = React.useCallback(
    (input: ToastInput | string) => {
      const normalized: ToastInput = typeof input === 'string' ? { message: input } : input;
      const id = idRef.current++;
      const durationMs = normalized.durationMs ?? 3200;
      const item: ToastItem = {
        id,
        message: normalized.message,
        variant: normalized.variant ?? 'info',
        durationMs,
      };
      setItems((prev) => [...prev.slice(-3), item]);
      if (durationMs > 0) {
        const timer = window.setTimeout(() => {
          timersRef.current.delete(id);
          setItems((prev) => prev.filter((entry) => entry.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [],
  );

  React.useEffect(() => {
    return () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current.clear();
    };
  }, []);

  const value = React.useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {items.length > 0 && (
        <div
          aria-live="polite"
          className="hs-titlebar-no-drag pointer-events-none fixed bottom-4 right-4 z-[60] flex max-w-sm flex-col gap-2"
        >
          {items.map((item) => {
            const style = VARIANT_STYLES[item.variant];
            return (
              <div
                key={item.id}
                role="status"
                className={cn(
                  'hs-toast-in pointer-events-auto flex items-center gap-2.5 rounded-hs-card border px-3.5 py-2.5 text-hs-sm shadow-hs-modal backdrop-blur-md',
                  style.wrap,
                )}
              >
                {style.icon}
                <span className="min-w-0 flex-1 leading-snug">{item.message}</span>
                <button
                  type="button"
                  aria-label="关闭提示"
                  onClick={() => dismissToast(item.id)}
                  className="rounded-hs-control p-0.5 text-hs-muted transition duration-hs-fast hover:bg-hs-hover hover:text-hs-text"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => 0,
      dismissToast: () => undefined,
    };
  }
  return ctx;
}
