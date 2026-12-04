import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertOctagon, AlertTriangle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  duration?: number;
}

let toastListener: ((toast: ToastMessage) => void) | null = null;

export const toast = {
  success: (title: string, message: string = '') => {
    if (toastListener) toastListener({ id: String(Date.now() + Math.random()), type: 'success', title, message });
  },
  error: (title: string, message: string = '') => {
    if (toastListener) toastListener({ id: String(Date.now() + Math.random()), type: 'error', title, message });
  },
  info: (title: string, message: string = '') => {
    if (toastListener) toastListener({ id: String(Date.now() + Math.random()), type: 'info', title, message });
  },
  warning: (title: string, message: string = '') => {
    if (toastListener) toastListener({ id: String(Date.now() + Math.random()), type: 'warning', title, message });
  }
};

const toastConfig = {
  success: {
    border: 'border-emerald-500/30',
    icon: <CheckCircle2 size={18} className="text-emerald-500" />,
  },
  error: {
    border: 'border-rose-500/30',
    icon: <AlertOctagon size={18} className="text-rose-500" />,
  },
  warning: {
    border: 'border-amber-500/30',
    icon: <AlertTriangle size={18} className="text-amber-500" />,
  },
  info: {
    border: 'border-sky-500/30',
    icon: <Info size={18} className="text-sky-500" />,
  },
};

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    toastListener = (newToast: ToastMessage) => {
      setToasts(prev => [...prev, newToast]);
      const duration = newToast.duration || 4500;
      const timer = setTimeout(() => {
        setToasts(prev => prev.filter(t => t.id !== newToast.id));
        timeoutsRef.current.delete(newToast.id);
      }, duration);
      timeoutsRef.current.set(newToast.id, timer);
    };
    return () => {
      toastListener = null;
      timeoutsRef.current.forEach(timer => clearTimeout(timer));
      timeoutsRef.current.clear();
    };
  }, []);

  const handleDismiss = (id: string) => {
    const timer = timeoutsRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timeoutsRef.current.delete(id);
    }
    setToasts(prev => prev.filter(x => x.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 lg:bottom-6 right-3 left-3 sm:left-auto sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm sm:w-full pointer-events-none mx-auto sm:mx-0 toast-container"
      aria-live="polite"
    >
      {toasts.map(t => {
        const conf = toastConfig[t.type];
        return (
          <div
            key={t.id}
            className={`
              pointer-events-auto p-4 rounded-2xl border shadow-[var(--shadow-elevated)] flex items-start gap-3 relative overflow-hidden
              transition-all duration-200 animate-slide-in-up bg-[var(--popover)] text-[var(--popover-foreground)] ${conf.border}
            `}
          >
            <div className="shrink-0 mt-0.5">
              {conf.icon}
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <h4 className="font-bold text-xs sm:text-sm text-[var(--fg)] leading-snug tracking-tight">
                {t.title}
              </h4>
              {t.message && (
                <p className="text-xs text-[var(--fg-muted)] mt-1 leading-relaxed">
                  {t.message}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => handleDismiss(t.id)}
              className="text-[var(--fg-muted)] hover:text-[var(--fg)] p-1 rounded-lg hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
              aria-label="Fechar notificação"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
