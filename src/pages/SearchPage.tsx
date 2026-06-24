import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, MapPin, Calendar, Users, SlidersHorizontal, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Property } from '../types';
import PropertyCard from '../components/PropertyCard';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../hooks/useWishlist';

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Enugu', 'Kano', 'Abeokuta', 'Calabar', 'Warri', 'Benin City'];
const today = new Date().toISOString().split('T')[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { wishlisted, toggle } = useWishlist();
  const [showAuth, setShowAuth] = useState(false);

  const [cityInput, setCityInput] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState(searchParams.get('checkIn') || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [guests, setGuests] = useState(parseInt(searchParams.get('guests') || '1'));
  const [propertyType, setPropertyType] = useState('');
  const [cityDropdown, setCityDropdown] = useState(false);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);
  const [sortBy, setSortBy] = useState('commission');

  const fetchProperties = useCallback(async (city: string, type: string, sort: string) => {
    setLoading(true);
    let query = supabase
      .from('properties')
      .select('*, profiles(full_name, host_tier)')
      .eq('status', 'approved')
      .eq('is_paused', false);

    if (city) query = query.ilike('city', `%${city}%`);
    if (type) query = query.eq('property_type', type);

    if (sort === 'price_asc')  query = query.order('price_per_night', { ascending: true });
    else if (sort === 'price_desc') query = query.order('price_per_night', { ascending: false });
    else if (sort === 'rating') query = query.order('avg_rating', { ascending: false });
    else query = query.order('commission_rate', { ascending: false }).order('avg_rating', { ascending: false }).order('created_at', { ascending: false });

    const { data } = await query;
    setProperties(data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchProperties(searchParams.get('city') || '', propertyType, sortBy);
  }, [fetchProperties, searchParams, propertyType, sortBy]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (cityInput) params.set('city', cityInput);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests > 1) params.set('guests', String(guests));
    setSearchParams(params);
  };

  const handleWishlist = async (propertyId: string) => {
    if (!user) { setShowAuth(true); return; }
    await toggle(propertyId);
  };

  const activeCity = searchParams.get('city');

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
                  {CITIES.filter(c => c.toLowerCase().includes(cityInput.toLowerCase()) || !cityInput).map(c => (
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
            <h1>{loading ? 'Searching...' : activeCity ? `Stays in ${activeCity}` : 'All Properties in Nigeria'}</h1>
            {!loading && <p>{properties.length} {properties.length === 1 ? 'property' : 'properties'} found</p>}
          </div>
          <div className="search-controls">
            <div className="filter-select-wrap">
              <select value={propertyType} onChange={e => setPropertyType(e.target.value)}>
                <option value="">All Types</option>
                {['apartment','house','villa','hotel','shortlet'].map(t => (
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

        {loading ? (
          <div className="loading-grid">
            {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton-card" />)}
          </div>
        ) : properties.length > 0 ? (
          <div className="properties-grid">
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
            <p>Try a different destination or explore all Nigerian properties</p>
            <button className="btn-primary" onClick={() => setSearchParams({})}>Show All Properties</button>
          </div>
        )}
      </div>

      <Footer />
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} defaultMode="signup" />}
    </div>
  );
}
