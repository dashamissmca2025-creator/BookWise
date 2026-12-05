import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Search } from 'lucide-react';
import { fetchPublicPublishers, fetchPublisherDetailBySlug } from '@/services/storefrontService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { BookCard } from '@/components/storefront/BookCard';
import { Input } from '@/components/FormControls';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function PublishersDirectoryPage() {
  const [publishers, setPublishers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPublishers(await fetchPublicPublishers());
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
    return publishers.filter(
      (p) => !q || p.name.toLowerCase().includes(q) || p.imprint_name?.toLowerCase().includes(q)
    );
  }, [publishers, search]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-soft pb-5 mb-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Publishing Houses &amp; Imprints</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Publishers</h1>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search publishers..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <LoadingState label="Loading publishers..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No publishers found" description="Active publishers will appear here once added in Admin." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((p) => {
            const url = getStoragePublicUrl(STORAGE_BUCKETS.PUBLISHER_LOGOS, p.logo_path);
            return (
              <Link
                key={p.id}
                to={`/publisher/${p.slug}`}
                className="rounded-editorial border border-border-soft bg-surface-white p-5 shadow-card hover:border-brand-forest/40 transition-colors flex flex-col"
              >
                <div className="h-16 w-16 rounded border border-border-soft bg-surface-warm flex items-center justify-center overflow-hidden">
                  {url ? <img src={url} alt={p.name} className="h-full w-full object-contain p-1.5" /> : <Building2 className="h-6 w-6 text-ink-muted" />}
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-ink-primary">{p.name}</h2>
                {p.imprint_name && <p className="text-xs text-brand-sage font-medium">Imprint: {p.imprint_name}</p>}
                {p.description && <p className="mt-2 text-xs text-ink-secondary line-clamp-3">{p.description}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PublisherDetailPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchPublisherDetailBySlug(slug));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="mx-auto max-w-[1320px] px-4 py-12"><LoadingState label="Loading publisher..." /></div>;
  if (error) return <div className="mx-auto max-w-[1320px] px-4 py-12"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12">
        <EmptyState title="Publisher not found" action={<Link to="/publishers" className="text-sm font-semibold text-brand-forest underline">Back to Publishers</Link>} />
      </div>
    );
  }

  const { publisher, books } = data;
  const logoUrl = getStoragePublicUrl(STORAGE_BUCKETS.PUBLISHER_LOGOS, publisher.logo_path);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12 space-y-10">
      <Link to="/publishers" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> All Publishers
      </Link>

      <div className="flex flex-col sm:flex-row items-start gap-6 rounded-editorial border border-border-soft bg-surface-white p-6 sm:p-8">
        <div className="h-24 w-24 shrink-0 rounded border border-border-soft bg-surface-warm flex items-center justify-center overflow-hidden">
          {logoUrl ? <img src={logoUrl} alt={publisher.name} className="h-full w-full object-contain p-2" /> : <Building2 className="h-8 w-8 text-ink-muted" />}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-sage">Publisher</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">{publisher.name}</h1>
          {publisher.imprint_name && <p className="text-sm text-brand-olive font-medium mt-0.5">Imprint: {publisher.imprint_name}</p>}
          {publisher.description && <p className="mt-3 text-sm leading-relaxed text-ink-secondary max-w-3xl">{publisher.description}</p>}
        </div>
      </div>

      <div>
        <h2 className="font-serif text-2xl font-semibold text-ink-primary mb-5">Books from {publisher.name}</h2>
        {books.length === 0 ? (
          <EmptyState title="No published books yet" />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {books.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
