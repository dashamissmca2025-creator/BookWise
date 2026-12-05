import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { fetchCustomerWishlist, toggleWishlistBook } from '@/services/customerAccountService';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (authLoading) return;
    if (!isAuthenticated || !user?.id) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      setItems(await fetchCustomerWishlist(user.id));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user?.id]);

  useEffect(() => {
    loadWishlist();
  }, [loadWishlist]);

  const savedBookIds = useMemo(() => new Set(items.map((w) => w.book_id)), [items]);

  const isSaved = useCallback((bookId) => savedBookIds.has(bookId), [savedBookIds]);

  const toggleWishlist = useCallback(
    async (bookId) => {
      if (!isAuthenticated || !user?.id) {
        toast.info('Sign in required', 'Please sign in to save books to your wishlist.');
        return false;
      }
      const currentlySaved = savedBookIds.has(bookId);
      try {
        const added = await toggleWishlistBook(user.id, bookId, currentlySaved);
        await loadWishlist();
        toast.success(added ? 'Saved to wishlist' : 'Removed from wishlist');
        return true;
      } catch (err) {
        toast.error('Wishlist update failed', err.message);
        return false;
      }
    },
    [isAuthenticated, loadWishlist, savedBookIds, toast, user?.id]
  );

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      loading,
      isSaved,
      toggleWishlist,
      refreshWishlist: loadWishlist,
    }),
    [items, loading, isSaved, toggleWishlist, loadWishlist]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
