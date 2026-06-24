import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Calendar, Users, SlidersHorizontal, ChevronDown, ShieldCheck, Star, Tag } from 'lucide-react';
import { hasSupabaseConfig, supabase } from '../lib/supabase';
import { Property, PropertyType } from '../types';
import PropertyCard from '../components/PropertyCard';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../hooks/useWishlist';
import { POPULAR_NIGERIA_CITIES, SAMPLE_PROPERTIES } from '../data/mockProperties';

const today = new Date().toISOString().split('T')[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
const PROPERTY_TYPES: PropertyType[] = ['apartment', 'house', 'villa', 'hotel', 'shortlet'];

function filterSampleProperties(city: string, type: string, sort: string, maxPrice: string) {
  const max = maxPrice ? Number(maxPrice) : Number.POSITIVE_INFINITY;
  const filtered = SAMPLE_PROPERTIES.filter(property => {
    const matchesCity = !city || property.city.toLowerCase().includes(city.toLowerCase());
    const matchesType = !type || property.property_type === type;
    const matchesPrice = property.price_per_night <= max;
    return matchesCity && matchesType && matchesPrice;
  });

  return [...filtered].sort((a, b) => {
    if (sort === 'price_asc') return a.price_per_night - b.price_per_night;
    if (sort === 'price_desc') return b.price_per_night - a.price_per_night;
    if (sort === 'rating') return b.avg_rating - a.avg_rating;
    return b.commission_rate - a.commission_rate || b.avg_rating - a.avg_rating;
  });
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { wishlisted, toggle } = useWishlist();
  const [showAuth, setShowAuth] = useState(false);

  const [cityInput, setCityInput] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(parseInt(searchParams.get('guests') || '1'));
  const [propertyType, setPropertyType] = useState(searchParams.get('type') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [cityDropdown, setCityDropdown] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState('commission');

  const fetchProperties = useCallback(async (city: string, type: string, sort: string, price: string) => {
    setLoading(true);

    if (!hasSupabaseConfig) {
      setProperties(filterSampleProperties(city, type, sort, price));
      setLoading(false);
      return;
    }

    try {
      let query = supabase
        .from('properties')
        .select('*, profiles(full_name, host_tier)')
        .eq('status', 'approved')
        .eq('is_paused', false);

      if (city) query = query.ilike('city', `%${city}%`);
      if (type) query = query.eq('property_type', type);
      if (price) query = query.lte('price_per_night', Number(price));

      if (sort === 'price_asc') query = query.order('price_per_night', { ascending: true });
      else if (sort === 'price_desc') query = query.order('price_per_night', { ascending: false });
      else if (sort === 'rating') query = query.order('avg_rating', { ascending: false });
      else query = query.order('commission_rate', { ascending: false }).order('avg_rating', { ascending: false }).order('created_at', { ascending: false });

      const { data } = await query;
      setProperties(data?.length ? data : filterSampleProperties(city, type, sort, price));
    } catch {
      setProperties(filterSampleProperties(city, type, sort, price));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProperties(searchParams.get('city') || '', propertyType, sortBy, maxPrice);
  }, [fetchProperties, searchParams, propertyType, sortBy, maxPrice]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (cityInput) params.set('city', cityInput);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests > 1) params.set('guests', String(guests));
    if (propertyType) params.set('type', propertyType);
    if (maxPrice) params.set('maxPrice', maxPrice);
    setSearchParams(params);
  };

  const handleWishlist = async (propertyId: string) => {
    if (!user) { setShowAuth(true); return; }
    await toggle(propertyId);
  };

  const activeCity = searchParams.get('city');
  const averagePrice = properties.length
    ? Math.round(properties.reduce((total, property) => total + property.price_per_night, 0) / properties.length)
    : 0;

  return (
    <div className="search-page">
      <div className="search-bar-band">
        <div className="container">
          <div className="inline-search-widget">
            <div className="isw-field isw-city">
              <MapPin size={14} className="isw-icon" />
              <input
                type="text"
                placeholder="Destination"
                value={cityInput}
                onChange={e => { setCityInput(e.target.value); setCityDropdown(true); }}
                onFocus={() => setCityDropdown(true)}
                onBlur={() => setTimeout(() => setCityDropdown(false), 150)}
              />
              {cityDropdown && (
                <div className="city-dropdown">
                  {POPULAR_NIGERIA_CITIES.filter(c => c.toLowerCase().includes(cityInput.toLowerCase()) || !cityInput).map(c => (
                    <button key={c} className="city-option"
                      onMouseDown={e => { e.preventDefault(); setCityInput(c); setCityDropdown(false); }}>
                      <MapPin size={12} /> {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="isw-sep" />
            <div className="isw-field">
              <Calendar size={14} className="isw-icon" />
              <input type="date" value={checkIn} min={today} onChange={e => setCheckIn(e.target.value)} />
            </div>
            <div className="isw-sep" />
            <div className="isw-field">
              <Calendar size={14} className="isw-icon" />
              <input type="date" value={checkOut} min={checkIn || tomorrow} onChange={e => setCheckOut(e.target.value)} />
            </div>
            <div className="isw-sep" />
            <div className="isw-field isw-guests">
              <Users size={14} className="isw-icon" />
              <span>{guests} {guests === 1 ? 'Guest' : 'Guests'}</span>
              <div className="guests-mini-btns">
                <button onClick={() => setGuests(Math.max(1, guests - 1))}>−</button>
                <button onClick={() => setGuests(Math.min(20, guests + 1))}>+</button>
              </div>
            </div>
            <button className="isw-search-btn" onClick={handleSearch}>
              <Search size={16} /> Search
            </button>
          </div>
        </div>
      </div>

      <div className="container search-results-container">
        <div className="search-results-header">
          <div>
            <span className="results-eyebrow">Search results</span>
            <h1>{loading ? 'Searching...' : activeCity ? `Stays in ${activeCity}` : 'All stays in Nigeria'}</h1>
            {!loading && <p>{properties.length} {properties.length === 1 ? 'property' : 'properties'} found{averagePrice ? ` - avg. ₦${averagePrice.toLocaleString()} per night` : ''}</p>}
          </div>
          <div className="search-controls">
            <div className="filter-select-wrap">
              <select value={propertyType} onChange={e => setPropertyType(e.target.value)}>
                <option value="">All Types</option>
                {PROPERTY_TYPES.map(t => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
              <ChevronDown size={13} />
            </div>
            <div className="sort-select-wrap">
              <SlidersHorizontal size={15} />
              <select value={sortBy} onChange={e => setSortBy(e.target.value)}>
                <option value="commission">Top Picks</option>
                <option value="rating">Highest Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
              <ChevronDown size={13} />
            </div>
          </div>
        </div>

        <div className="search-layout">
          <aside className="search-sidebar">
            <div className="map-teaser">
              <MapPin size={28} />
              <strong>Explore stays on the map</strong>
              <span>Lagos, Abuja, Port Harcourt, Ibadan and more</span>
            </div>

            <div className="filter-panel">
              <h3>Filter by</h3>
              <label className="filter-field">
                <span>Your budget per night</span>
                <select value={maxPrice} onChange={e => setMaxPrice(e.target.value)}>
                  <option value="">Any price</option>
                  <option value="40000">Up to ₦40,000</option>
                  <option value="60000">Up to ₦60,000</option>
                  <option value="80000">Up to ₦80,000</option>
                  <option value="100000">Up to ₦100,000</option>
                </select>
              </label>

              <div className="filter-group">
                <span className="filter-group-title">Popular filters</span>
                {['Verified hosts', 'Pay at property', 'Breakfast included', 'Airport pickup'].map(item => (
                  <label key={item} className="checkbox-row">
                    <input type="checkbox" />
                    <span>{item}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="why-book-card">
              <h3>Why book with RoamNaija?</h3>
              <p><ShieldCheck size={14} /> Verified listings and host profiles</p>
              <p><Tag size={14} /> NGN prices with local payment options</p>
              <p><Star size={14} /> Reviews from real guests</p>
            </div>
          </aside>

          <div className="search-results-main">
            <div className="results-summary-card">
              <div>
                <strong>Find the right Nigerian stay</strong>
                <p>Compare shortlets, apartments, hotels, and villas with transparent prices and useful amenities.</p>
              </div>
              <button className="btn-primary btn-sm" onClick={handleSearch}>Update search</button>
            </div>

            {loading ? (
              <div className="loading-grid">
                {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton-card" />)}
              </div>
            ) : properties.length > 0 ? (
              <div className="properties-grid search-properties-grid">
                {properties.map(p => (
                  <PropertyCard key={p.id} property={p}
                    isWishlisted={wishlisted.has(p.id)}
                    onWishlist={handleWishlist}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">🏠</div>
                <h3>No properties found{activeCity ? ` in ${activeCity}` : ''}</h3>
                <p>Try a different destination, property type, or price range</p>
                <button className="btn-primary" onClick={() => { setPropertyType(''); setMaxPrice(''); setSearchParams({}); }}>Show All Properties</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Footer />
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} defaultMode="signup" />}
    </div>
  );
}
