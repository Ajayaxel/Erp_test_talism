import { ArrowUpDown } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

export function DataTable({
  columns,
  rows,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new entry.',
  sortBy,
  sortOrder,
  onSort,
  onRowClick,
  rowKey = '_id',
}) {
  if (loading) {
    return <TableSkeleton rows={5} cols={columns.length} />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-subtle bg-surface">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-subtle text-left text-sm">
          <thead className="bg-surface-muted/60 text-xs font-medium text-ink-secondary">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-5 py-3.5 whitespace-nowrap ${col.align === 'right' ? 'text-right' : ''}`}
                >
                  {col.sortable && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className="inline-flex items-center gap-1.5 font-medium text-ink-secondary transition hover:text-ink-primary"
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown
                        className={`h-3.5 w-3.5 ${
                          sortBy === col.key ? 'text-lavender-strong' : 'text-ink-muted'
                        }`}
                      />
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            {rows.map((row, index) => (
              <tr
                key={(typeof rowKey === 'function' ? rowKey(row) : row[rowKey]) ?? index}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors hover:bg-surface-muted/50 ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-5 py-3.5 align-middle ${
                      col.align === 'right' ? 'text-right' : ''
                    } ${col.className || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
