export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded-xl bg-surface-muted ${className}`} />;
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-subtle bg-surface p-5">
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }).map((__, colIdx) => (
              <Skeleton key={colIdx} className="h-5" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
