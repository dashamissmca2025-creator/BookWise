import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import {
  fetchAuthenticatedCart,
  hydrateGuestCartItems,
  removeAuthenticatedCartItem,
  upsertAuthenticatedCartItem,
} from '@/services/customerAccountService';

const GUEST_CART_KEY = 'bookwise_guest_cart_v1';
const CartContext = createContext(null);

function readGuestStorage() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x) => x && x.bookId && x.variantId && Number(x.quantity) > 0)
      : [];
  } catch {
    return [];
  }
}

function writeGuestStorage(entries) {
  try {
    if (!entries?.length) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(entries));
    }
  } catch {
    // Ignore storage quota issues
  }
}

export function CartProvider({ children }) {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mergedForUserRef = useRef(null);

  const loadCart = useCallback(async () => {
    if (authLoading) return;
    setLoading(true);
    try {
      if (isAuthenticated && user?.id) {
        // Merge any guest cart entries into persistent Supabase cart on sign-in
        if (mergedForUserRef.current !== user.id) {
          const guestItems = readGuestStorage();
          if (guestItems.length > 0) {
            for (const g of guestItems) {
              try {
                await upsertAuthenticatedCartItem({
                  userId: user.id,
                  bookId: g.bookId,
                  variantId: g.variantId,
                  deltaQuantity: g.quantity,
                });
              } catch {
                // Skip invalid or unavailable items during merge
              }
            }
            writeGuestStorage([]);
          }
          mergedForUserRef.current = user.id;
        }
        const { items: dbItems } = await fetchAuthenticatedCart(user.id);
        setItems(dbItems);
      } else {
        mergedForUserRef.current = null;
        const guestEntries = readGuestStorage();
        const hydrated = await hydrateGuestCartItems(guestEntries);
        setItems(hydrated);
      }
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user?.id]);

  useEffect(() => {
    loadCart();
  }, [loadCart]);

  const addItem = useCallback(
    async ({ bookId, variantId, quantity = 1, availableStock, openDrawer = true }) => {
      const qty = Math.max(1, Number(quantity || 1));
      const existing = items.find((i) => i.variantId === variantId);
      const nextTotalQty = (existing?.quantity || 0) + qty;
      if (availableStock !== undefined && nextTotalQty > availableStock) {
        toast.error('Stock limit reached', `Only ${availableStock} unit(s) available for this edition.`);
        return false;
      }

      try {
        if (isAuthenticated && user?.id) {
          await upsertAuthenticatedCartItem({ userId: user.id, bookId, variantId, deltaQuantity: qty });
        } else {
          const guest = readGuestStorage();
          const idx = guest.findIndex((g) => g.variantId === variantId);
          if (idx >= 0) {
            guest[idx].quantity += qty;
          } else {
            guest.push({ bookId, variantId, quantity: qty });
          }
          writeGuestStorage(guest);
        }
        await loadCart();
        if (openDrawer) setDrawerOpen(true);
        toast.success('Added to cart', 'Book added to your shopping bag.');
        return true;
      } catch (err) {
        toast.error('Unable to add to cart', err.message);
        return false;
      }
    },
    [isAuthenticated, items, loadCart, toast, user?.id]
  );

  const removeItem = useCallback(
    async (variantId) => {
      try {
        if (isAuthenticated && user?.id) {
          await removeAuthenticatedCartItem(user.id, variantId);
        } else {
          const guest = readGuestStorage().filter((g) => g.variantId !== variantId);
          writeGuestStorage(guest);
        }
        await loadCart();
        toast.info('Removed from cart', 'Item removed from your shopping bag.');
      } catch (err) {
        toast.error('Remove failed', err.message);
      }
    },
    [isAuthenticated, loadCart, toast, user?.id]
  );

  const updateQuantity = useCallback(
    async (variantId, nextQty, availableStock) => {
      const qty = Number(nextQty);
      if (qty <= 0) {
        return removeItem(variantId);
      }
      if (availableStock !== undefined && qty > availableStock) {
        toast.error('Insufficient stock', `Only ${availableStock} unit(s) available.`);
        return;
      }

      try {
        if (isAuthenticated && user?.id) {
          const current = items.find((i) => i.variantId === variantId);
          if (!current) return;
          await upsertAuthenticatedCartItem({
            userId: user.id,
            bookId: current.bookId,
            variantId,
            exactQuantity: qty,
          });
        } else {
          const guest = readGuestStorage().map((g) => (g.variantId === variantId ? { ...g, quantity: qty } : g));
          writeGuestStorage(guest);
        }
        await loadCart();
      } catch (err) {
        toast.error('Update failed', err.message);
      }
    },
    [isAuthenticated, items, loadCart, removeItem, toast, user?.id]
  );

  const totalCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const subtotal = useMemo(
    () => Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      loading,
      totalCount,
      subtotal,
      drawerOpen,
      setDrawerOpen,
      refreshCart: loadCart,
      addItem,
      updateQuantity,
      removeItem,
    }),
    [items, loading, totalCount, subtotal, drawerOpen, loadCart, addItem, updateQuantity, removeItem]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
