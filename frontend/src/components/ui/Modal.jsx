import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from './Button';

const SIZES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
};

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  disableBackdropClose = false,
  children,
}) {
  useEffect(() => {
    if (!open || disableBackdropClose) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, disableBackdropClose, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-primary/45 p-4 backdrop-blur-md transition-opacity duration-200"
      onClick={() => {
        if (!disableBackdropClose) onClose?.();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-view-enter w-full ${
          SIZES[size] || SIZES.md
        } max-h-[90vh] overflow-y-auto rounded-2xl border border-subtle bg-surface p-6 shadow-2xl`}
      >
        {title ? (
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-ink-primary">{title}</h2>
              {subtitle ? <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={disableBackdropClose}
              className="rounded-lg p-1.5 text-ink-muted transition hover:bg-surface-muted hover:text-ink-primary disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message,
  targetLabel,
  targetSublabel,
  confirmLabel = 'Confirm',
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      disableBackdropClose={loading}
    >
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-bg text-danger ring-4 ring-danger-bg/60">
          <AlertTriangle className="h-6 w-6" />
        </div>

        <h2 className="text-lg font-semibold text-ink-primary">{title}</h2>
        <p className="mt-2 text-sm text-ink-secondary">{message}</p>

        {targetLabel ? (
          <div className="mt-4 rounded-xl border border-subtle bg-accent-banner px-4 py-3 text-left">
            <p className="text-xs font-semibold text-ink-primary">{targetLabel}</p>
            {targetSublabel ? (
              <p className="mt-0.5 text-[11px] text-ink-muted">{targetSublabel}</p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={onClose} disabled={loading} className="w-full">
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} disabled={loading} className="w-full">
            {loading ? 'Deleting...' : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
