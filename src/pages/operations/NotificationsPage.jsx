import { useCallback, useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import { fetchNotifications, markNotificationRead } from '@/services/adminService';
import { formatDateTimeIST } from '@/lib/formatters';
import { Badge, getStatusTone } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await fetchNotifications());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      toast.error('Failed to mark read', err.message);
    }
  };

  if (loading) return <LoadingState label="Loading administrative notifications..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Card title="Administrative Notifications" subtitle="Low stock, out-of-stock, order, and system alerts.">
      {items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="Alerts for low-stock thresholds, out-of-stock items, and new orders appear here."
        />
      ) : (
        <ul className="divide-y divide-border-soft">
          {items.map((n) => (
            <li
              key={n.id}
              className={`flex flex-wrap items-start justify-between gap-3 py-3.5 px-2 rounded ${
                n.is_read ? 'opacity-70' : 'bg-surface-ivory/60'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge tone={getStatusTone(n.severity)}>{n.severity}</Badge>
                  <p className="text-sm font-semibold text-ink-primary">{n.title}</p>
                </div>
                <p className="text-xs text-ink-secondary">{n.message}</p>
                <p className="text-[11px] text-ink-muted">{formatDateTimeIST(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <Button variant="secondary" size="sm" onClick={() => handleMarkRead(n.id)}>
                  <Check className="h-3.5 w-3.5" /> Mark Read
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
