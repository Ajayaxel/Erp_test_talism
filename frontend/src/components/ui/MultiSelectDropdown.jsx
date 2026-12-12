import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { Avatar } from './Avatar';

export function MultiSelectDropdown({
  label,
  placeholder = 'Select users...',
  options = [],
  value = [],
  onChange,
  emptyMessage = 'No active users available.',
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const selectedOptions = useMemo(
    () => options.filter((opt) => value.includes(opt.value)),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) ||
        (opt.sublabel || '').toLowerCase().includes(query)
    );
  }, [options, search]);

  const toggleOption = (optionValue) => {
    const exists = value.includes(optionValue);
    onChange(exists ? value.filter((id) => id !== optionValue) : [...value, optionValue]);
  };

  const removeOption = (e, optionValue) => {
    e.stopPropagation();
    onChange(value.filter((id) => id !== optionValue));
  };

  return (
    <div ref={containerRef} className="space-y-1.5">
      {label ? <span className="block text-xs font-medium text-ink-secondary">{label}</span> : null}

      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border bg-surface px-3 py-1.5 text-left text-sm transition ${
          open
            ? 'border-lavender ring-2 ring-lavender/20'
            : 'border-subtle hover:border-strong'
        }`}
      >
        <div className="flex flex-1 flex-wrap items-center gap-1.5">
          {selectedOptions.length === 0 ? (
            <span className="text-ink-muted">{placeholder}</span>
          ) : (
            selectedOptions.map((opt) => (
              <span
                key={opt.value}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2 py-0.5 text-xs font-medium text-lavender-strong"
              >
                <Avatar name={opt.label} avatarUrl={opt.avatarUrl} size="xs" />
                <span>{opt.label}</span>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => removeOption(e, opt.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') removeOption(e, opt.value);
                  }}
                  className="rounded-sm p-0.5 transition hover:bg-surface/70"
                  aria-label={`Remove ${opt.label}`}
                >
                  <X className="h-3 w-3" />
                </span>
              </span>
            ))
          )}
        </div>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open ? (
        <div className="animate-view-enter rounded-xl border border-subtle bg-surface p-2 shadow-lg">
          {options.length > 4 ? (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="text"
                placeholder="Search users..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-full rounded-lg border border-subtle bg-surface-muted/40 pr-3 pl-8 text-xs text-ink-primary placeholder:text-ink-muted focus:border-lavender focus:outline-none"
              />
            </div>
          ) : null}

          <div className="max-h-44 space-y-1 overflow-y-auto">
            {filteredOptions.length === 0 ? (
              <p className="py-3 text-center text-xs text-ink-muted">{emptyMessage}</p>
            ) : (
              filteredOptions.map((opt) => {
                const selected = value.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOption(opt.value)}
                    className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs transition ${
                      selected
                        ? 'bg-accent-soft text-ink-primary'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink-primary'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={opt.label} avatarUrl={opt.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <span className="font-medium text-ink-primary">{opt.label}</span>
                        {opt.sublabel ? (
                          <span className="ml-2 text-ink-muted">{opt.sublabel}</span>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        selected
                          ? 'border-lavender-strong bg-lavender-strong text-surface'
                          : 'border-strong bg-surface'
                      }`}
                    >
                      {selected ? <Check className="h-3 w-3" /> : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
