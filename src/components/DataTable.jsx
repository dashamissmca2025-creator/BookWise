import { EmptyState, LoadingState } from './StateViews';

export function DataTable({
  columns,
  rows,
  loading = false,
  emptyTitle = 'No records found',
  emptyDescription = 'There are no entries matching your current filters.',
  emptyAction,
  keyField = 'id',
}) {
  if (loading) {
    return <LoadingState label="Loading records..." />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  }

  return (
    <div className="overflow-x-auto rounded-editorial border border-border-soft bg-surface-white">
      <table className="min-w-full divide-y divide-border-soft text-left text-sm">
        <thead className="bg-surface-warm/70">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink-secondary whitespace-nowrap ${col.headerClassName || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-soft">
          {rows.map((row, idx) => (
            <tr key={row[keyField] ?? idx} className="hover:bg-surface-ivory/60 transition-colors">
              {columns.map((col) => (
                <td key={col.key} className={`px-4 py-3 align-middle text-ink-primary ${col.cellClassName || ''}`}>
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
