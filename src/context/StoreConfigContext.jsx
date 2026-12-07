import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured } from '@/lib/supabaseClient';
import { fetchPublicCategories, fetchPublicStoreConfig } from '@/services/storefrontService';

const StoreConfigContext = createContext(null);

export function StoreConfigProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const refreshConfig = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    try {
      const [cfg, cats] = await Promise.all([fetchPublicStoreConfig(), fetchPublicCategories()]);
      setConfig(cfg);
      setCategories(cats);
    } catch {
      // Fail softly; pages show specific errors if critical data fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshConfig();
  }, [refreshConfig]);

  const value = useMemo(
    () => ({
      config,
      website: config?.website || {},
      gst: config?.gst || {},
      shipping: config?.shipping || {},
      payment: config?.payment || {},
      shippingZones: config?.shipping_zones || [],
      shippingMethods: config?.shipping_methods || [],
      categories,
      loading,
      refreshConfig,
    }),
    [config, categories, loading, refreshConfig]
  );

  return <StoreConfigContext.Provider value={value}>{children}</StoreConfigContext.Provider>;
}

export function useStoreConfig() {
  const ctx = useContext(StoreConfigContext);
  if (!ctx) throw new Error('useStoreConfig must be used within StoreConfigProvider');
  return ctx;
}
