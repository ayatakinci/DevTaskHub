'use client';
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { clsx } from 'clsx';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

interface ToastContextValue {
  toast: (opts: Omit<ToastMessage, 'id'>) => void;
}

// ─── Context ─────────────────────────────────────────────────────────────────

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

// ─── Individual Toast ────────────────────────────────────────────────────────

const icons: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle  size={16} className="text-emerald-500 shrink-0" />,
  error:   <XCircle      size={16} className="text-red-500    shrink-0" />,
  warning: <AlertTriangle size={16} className="text-amber-500  shrink-0" />,
  info:    <Info          size={16} className="text-sky-500    shrink-0" />,
};

const borders: Record<ToastType, string> = {
  success: 'border-l-emerald-500',
  error:   'border-l-red-500',
  warning: 'border-l-amber-500',
  info:    'border-l-sky-500',
};

function Toast({
  toast: t,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  const [exiting, setExiting] = useState(false);

  function dismiss() {
    setExiting(true);
    setTimeout(() => onDismiss(t.id), 150);
  }

  useEffect(() => {
    const timer = setTimeout(dismiss, t.duration ?? 4000);
    return () => clearTimeout(timer);
  }, [t.id]);

  return (
    <div
      role="alert"
      aria-live="polite"
      className={clsx(
        'flex items-start gap-3 min-w-[280px] max-w-sm w-full',
        'bg-white rounded-xl shadow-lg border border-gray-100 border-l-4 px-4 py-3',
        'pointer-events-auto',
        borders[t.type],
        exiting ? 'animate-slide-out-right' : 'animate-toast-in',
      )}
    >
      {icons[t.type]}
      <p className="flex-1 text-sm text-gray-800 font-medium">{t.message}</p>
      <button
        onClick={dismiss}
        className="ml-1 shrink-0 text-gray-400 hover:text-gray-600
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
        aria-label="Dismiss notification"
      >
        <X size={14} />
      </button>
    </div>
  );
}

// ─── Provider ────────────────────────────────────────────────────────────────

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const counter = useRef(0);

  const toast = useCallback((opts: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${++counter.current}`;
    setToasts((prev) => [...prev, { ...opts, id }]);
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}

      {/* Toast stack — fixed bottom-right, stacks upward */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 items-end pointer-events-none"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
