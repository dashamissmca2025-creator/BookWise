import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Search, User } from 'lucide-react';
import { fetchAuthorDetailBySlug, fetchPublicAuthors } from '@/services/storefrontService';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { BookCard } from '@/components/storefront/BookCard';
import { Input } from '@/components/FormControls';
import { EmptyState, ErrorState, LoadingState } from '@/components/StateViews';

export function AuthorsDirectoryPage() {
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setAuthors(await fetchPublicAuthors());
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
    return authors.filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [authors, search]);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-soft pb-5 mb-8">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">Writers &amp; Thinkers</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Authors</h1>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <Input placeholder="Search authors..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loading ? (
        <LoadingState label="Loading authors..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No authors found" description="Active authors from our catalogue will appear here." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((a) => {
            const url = getStoragePublicUrl(STORAGE_BUCKETS.AUTHOR_IMAGES, a.image_path);
            return (
              <Link
                key={a.id}
                to={`/author/${a.slug}`}
                className="rounded-editorial border border-border-soft bg-surface-white p-5 shadow-card hover:border-brand-forest/40 transition-colors flex flex-col items-center text-center"
              >
                <div className="h-24 w-24 rounded-full overflow-hidden border border-border-soft bg-surface-warm flex items-center justify-center">
                  {url ? <img src={url} alt={a.name} className="h-full w-full object-cover" /> : <User className="h-8 w-8 text-ink-muted" />}
                </div>
                <h2 className="mt-3 font-serif text-xl font-semibold text-ink-primary">{a.name}</h2>
                {a.biography && <p className="mt-1 text-xs text-ink-secondary line-clamp-3">{a.biography}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AuthorDetailPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await fetchAuthorDetailBySlug(slug));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <div className="mx-auto max-w-[1320px] px-4 py-12"><LoadingState label="Loading author profile..." /></div>;
  if (error) return <div className="mx-auto max-w-[1320px] px-4 py-12"><ErrorState message={error} onRetry={load} /></div>;
  if (!data) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12">
        <EmptyState title="Author not found" description="This author profile is unavailable." action={<Link to="/authors" className="text-sm font-semibold text-brand-forest underline">Back to Authors</Link>} />
      </div>
    );
  }

  const { author, books } = data;
  const imgUrl = getStoragePublicUrl(STORAGE_BUCKETS.AUTHOR_IMAGES, author.image_path);

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12 space-y-10">
      <Link to="/authors" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> All Authors
      </Link>

      <div className="flex flex-col sm:flex-row items-start gap-6 rounded-editorial border border-border-soft bg-surface-white p-6 sm:p-8">
        <div className="h-28 w-28 shrink-0 rounded-full overflow-hidden border border-border-soft bg-surface-warm flex items-center justify-center">
          {imgUrl ? <img src={imgUrl} alt={author.name} className="h-full w-full object-cover" /> : <User className="h-10 w-10 text-ink-muted" />}
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-sage">Author</p>
          <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">{author.name}</h1>
          {author.biography && <p className="mt-3 text-sm leading-relaxed text-ink-secondary max-w-3xl">{author.biography}</p>}
        </div>
      </div>

      <div>
        <h2 className="font-serif text-2xl font-semibold text-ink-primary mb-5">Books by {author.name}</h2>
        {books.length === 0 ? (
          <EmptyState title="No published books yet" description="Published titles by this author will appear here." />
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
