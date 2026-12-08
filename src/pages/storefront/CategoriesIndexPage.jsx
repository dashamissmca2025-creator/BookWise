import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import { useStoreConfig } from '@/context/StoreConfigContext';
import { getCategoryFallbackImage, resolveCategoryImageUrl } from '@/lib/categoryImages';
import { getStoragePublicUrl } from '@/lib/supabaseClient';
import { STORAGE_BUCKETS } from '@/utils/constants';
import { EmptyState, LoadingState } from '@/components/StateViews';

export function CategoriesIndexPage() {
  const { categories, loading } = useStoreConfig();

  const grouped = useMemo(() => {
    const parents = categories.filter((c) => !c.parent_id);
    return parents.map((p) => ({
      ...p,
      children: categories.filter((c) => c.parent_id === p.id),
    }));
  }, [categories]);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1320px] px-4 py-12 sm:px-8 lg:px-12">
        <LoadingState label="Loading categories..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-10 sm:px-8 lg:px-12">
      <div className="border-b border-border-soft pb-5 mb-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-sage">BookWise Taxonomy</p>
        <h1 className="mt-1 font-serif text-4xl font-semibold text-ink-primary">Browse Categories</h1>
        <p className="mt-1 text-sm text-ink-secondary">Explore books organized by genre, discipline, and reader interest.</p>
      </div>

      {grouped.length === 0 ? (
        <EmptyState title="No categories available" description="Active categories will appear here once published." />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {grouped.map((cat) => {
            const storageUrl = cat.image_path
              ? getStoragePublicUrl(STORAGE_BUCKETS.CATEGORY_IMAGES, cat.image_path)
              : null;
            const fallbackUrl = getCategoryFallbackImage(cat);
            const imgUrl = resolveCategoryImageUrl(cat, storageUrl);
            return (
              <div key={cat.id} className="rounded-editorial border border-border-soft bg-surface-white overflow-hidden shadow-card flex flex-col">
                <Link to={`/category/${cat.slug}`} className="relative h-40 bg-brand-forest flex items-end p-5 text-surface-white">
                  {imgUrl && (
                    <img
                      src={imgUrl}
                      alt={cat.name}
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.src !== fallbackUrl && !e.currentTarget.dataset.fallbackApplied) {
                          e.currentTarget.dataset.fallbackApplied = '1';
                          e.currentTarget.src = fallbackUrl;
                        }
                      }}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-forest-deep/90 via-brand-forest-deep/45 to-transparent" />
                  <div className="relative z-10 flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-accent-gold" aria-hidden="true" />
                    <h2 className="font-serif text-2xl font-semibold">{cat.name}</h2>
                  </div>
                </Link>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    {cat.description && <p className="text-xs text-ink-secondary leading-relaxed">{cat.description}</p>}
                    {cat.children.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cat.children.map((sub) => (
                          <Link
                            key={sub.id}
                            to={`/category/${sub.slug}`}
                            className="rounded-editorial border border-border-soft bg-surface-ivory px-2.5 py-1 text-xs text-ink-primary hover:bg-surface-warm"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link to={`/category/${cat.slug}`} className="text-xs font-semibold text-brand-forest hover:underline">
                    Browse {cat.name} →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
