import { PanelLeft, PanelTop } from 'lucide-react';
import { NAV_LAYOUT_MODES } from '../../config/navigation';

export function LayoutModeToggle({ mode, onChange, compact = false }) {
  const isTopnav = mode === NAV_LAYOUT_MODES.TOPNAV;

  return (
    <div
      className="inline-flex items-center rounded-xl border border-subtle bg-surface-muted/70 p-0.5"
      role="group"
      aria-label="Navigation layout mode"
    >
      <button
        type="button"
        onClick={() => onChange(NAV_LAYOUT_MODES.TOPNAV)}
        title="Top navbar layout"
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
          isTopnav
            ? 'bg-surface text-ink-primary shadow-xs'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
      >
        <PanelTop className="h-3.5 w-3.5" />
        {!compact ? <span className="hidden sm:inline">Topbar</span> : null}
      </button>
      <button
        type="button"
        onClick={() => onChange(NAV_LAYOUT_MODES.SIDEBAR)}
        title="Sidebar layout"
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
          !isTopnav
            ? 'bg-surface text-ink-primary shadow-xs'
            : 'text-ink-muted hover:text-ink-primary'
        }`}
      >
        <PanelLeft className="h-3.5 w-3.5" />
        {!compact ? <span className="hidden sm:inline">Sidebar</span> : null}
      </button>
    </div>
  );
}
