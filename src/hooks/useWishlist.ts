import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Property } from '../types';

export function useWishlist() {
  const { user } = useAuth();
  const [wishlisted, setWishlisted] = useState<Set<string>>(new Set());
  const [wishlistProperties, setWishlistProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchWishlist = useCallback(async () => {
    if (!user) { setWishlisted(new Set()); setWishlistProperties([]); return; }
    const { data } = await supabase
      .from('wishlists')
      .select('property_id, properties(*, profiles(full_name, host_tier))')
      .eq('user_id', user.id);
    if (data) {
      setWishlisted(new Set(data.map((w: any) => w.property_id)));
      setWishlistProperties(data.map((w: any) => w.properties).filter(Boolean) as Property[]);
    }
  }, [user]);

  useEffect(() => { fetchWishlist(); }, [fetchWishlist]);

  const toggle = async (propertyId: string): Promise<boolean> => {
    if (!user) return false;
    setLoading(true);
    if (wishlisted.has(propertyId)) {
      await supabase.from('wishlists').delete()
        .eq('property_id', propertyId).eq('user_id', user.id);
      setWishlisted(prev => { const next = new Set(prev); next.delete(propertyId); return next; });
      setWishlistProperties(prev => prev.filter(p => p.id !== propertyId));
    } else {
      await supabase.from('wishlists').insert({ property_id: propertyId, user_id: user.id });
      setWishlisted(prev => new Set([...prev, propertyId]));
      // Fetch the full property to add to list
      const { data } = await supabase
        .from('properties')
        .select('*, profiles(full_name, host_tier)')
        .eq('id', propertyId)
        .maybeSingle();
      if (data) setWishlistProperties(prev => [data as Property, ...prev]);
    }
    setLoading(false);
    return true;
  };

  return { wishlisted, wishlistProperties, toggle, loading };
}
