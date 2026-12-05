import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { fetchActivityLogs } from '@/services/adminService';
import { formatDateTimeIST } from '@/lib/formatters';
import { Badge } from '@/components/Badge';
import { DataTable } from '@/components/DataTable';
import { Input } from '@/components/FormControls';
import { ErrorState } from '@/components/StateViews';

export function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setLogs(await fetchActivityLogs());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter(
      (l) =>
        !q ||
        l.summary?.toLowerCase().includes(q) ||
        l.action?.toLowerCase().includes(q) ||
        l.actor_email_snapshot?.toLowerCase().includes(q) ||
        l.entity_type?.toLowerCase().includes(q)
    );
  }, [logs, search]);

  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns = [
    {
      key: 'created_at',
      label: 'Timestamp (IST)',
      render: (l) => <span className="text-xs text-ink-secondary whitespace-nowrap">{formatDateTimeIST(l.created_at)}</span>,
    },
    {
      key: 'actor',
      label: 'Actor',
      render: (l) => (
        <div className="text-xs">
          <p className="font-medium text-ink-primary">{l.actor_email_snapshot || 'System'}</p>
          <p className="text-ink-muted">{l.actor_role_snapshot || '—'}</p>
        </div>
      ),
    },
    { key: 'action', label: 'Action', render: (l) => <Badge tone="forest">{l.action}</Badge> },
    { key: 'entity_type', label: 'Entity', render: (l) => <span className="text-xs font-mono">{l.entity_type}</span> },
    { key: 'summary', label: 'Summary', render: (l) => <span className="text-xs text-ink-primary">{l.summary}</span> },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-editorial border border-border-soft bg-surface-white p-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search action, actor, entity, or summary..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <p className="text-xs text-ink-muted">Audit logs never store passwords, secret keys, or payment credentials.</p>
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={loading}
        emptyTitle="No activity recorded yet"
      />
    </div>
  );
}
