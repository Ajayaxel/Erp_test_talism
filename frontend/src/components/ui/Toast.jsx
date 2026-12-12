import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const TOAST_META = {
  success: {
    label: 'Success',
    iconBg: 'bg-success-bg text-success',
    barBg: 'bg-success',
    border: 'border-success/25',
    Icon: CheckCircle2,
  },
  error: {
    label: 'Error',
    iconBg: 'bg-danger-bg text-danger',
    barBg: 'bg-danger',
    border: 'border-danger/25',
    Icon: AlertCircle,
  },
  info: {
    label: 'Notice',
    iconBg: 'bg-brand-soft text-brand',
    barBg: 'bg-brand',
    border: 'border-brand/25',
    Icon: Info,
  },
};

export function ToastContainer({ toasts = [], onDismiss }) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed top-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:top-5 sm:right-5"
      aria-live="polite"
      aria-atomic="true"
    >
      {toasts.map((toast) => {
        const meta = TOAST_META[toast.type] || TOAST_META.info;
        const Icon = meta.Icon;

        return (
          <div
            key={toast.id}
            role="alert"
            className={`animate-toast-in pointer-events-auto relative overflow-hidden rounded-2xl border ${meta.border} bg-surface shadow-lg`}
          >
            <div className="flex items-start gap-3 px-4 py-3.5">
              <div
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-ink-primary">{meta.label}</p>
                <p className="mt-0.5 break-words text-xs text-ink-secondary">{toast.message}</p>
              </div>

              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="rounded-lg p-1 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary"
                aria-label="Close notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className={`animate-toast-progress h-0.5 w-full ${meta.barBg}`} />
          </div>
        );
      })}
    </div>
  );
}
