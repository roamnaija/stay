import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Users,
  ShieldCheck,
  BadgeDollarSign,
  Headphones,
  ArrowRight,
  Car,
  ChevronRight,
  Star,
  Building2,
  Landmark,
  Plane,
  Tag,
  Clock3,
} from 'lucide-react';
import { hasSupabaseConfig, supabase } from '../lib/supabase';
import { Property } from '../types';
import PropertyCard from '../components/PropertyCard';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../hooks/useWishlist';
import { POPULAR_NIGERIA_CITIES, SAMPLE_PROPERTIES } from '../data/mockProperties';

const HERO_BG = 'https://images.pexels.com/photos/2477839/pexels-photo-2477839.jpeg?auto=compress&cs=tinysrgb&w=1600';

const CITY_CARDS = [
  { name: 'Lagos', img: 'https://images.pexels.com/photos/1707822/pexels-photo-1707822.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Beach clubs, business trips, nightlife', stays: '1,240 stays' },
  { name: 'Abuja', img: 'https://images.pexels.com/photos/417192/pexels-photo-417192.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Capital city hotels and apartments', stays: '830 stays' },
  { name: 'Port Harcourt', img: 'https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Garden City shortlets and suites', stays: '520 stays' },
  { name: 'Ibadan', img: 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Family villas and city apartments', stays: '410 stays' },
  { name: 'Enugu', img: 'https://images.pexels.com/photos/2029722/pexels-photo-2029722.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Hillside apartments and guest homes', stays: '290 stays' },
  { name: 'Calabar', img: 'https://images.pexels.com/photos/261169/pexels-photo-261169.jpeg?auto=compress&cs=tinysrgb&w=800', desc: 'Culture trips and marina guest houses', stays: '210 stays' },
];

const ATTRACTIONS = [
  { name: 'Zuma Rock',   city: 'Abuja',    img: 'https://images.pexels.com/photos/2844474/pexels-photo-2844474.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { name: 'Lekki Beach', city: 'Lagos',    img: 'https://images.pexels.com/photos/1707822/pexels-photo-1707822.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { name: 'Olumo Rock',  city: 'Abeokuta', img: 'https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=600'   },
  { name: 'Obudu Ranch', city: 'Cross River', img: 'https://images.pexels.com/photos/2029722/pexels-photo-2029722.jpeg?auto=compress&cs=tinysrgb&w=600' },
];

const TRAVEL_TABS = [
  { label: 'Stays', icon: Building2, active: true },
  { label: 'Flights', icon: Plane },
  { label: 'Attractions', icon: Landmark },
  { label: 'Airport taxis', icon: Car },
];

const DEALS = [
  {
    title: 'Weekend deals in Lagos',
    copy: 'Save on verified VI, Lekki, and Ikeja stays for your next city break.',
    badge: 'Up to 25% off',
    city: 'Lagos',
  },
  {
    title: 'Business travel in Abuja',
    copy: 'Quiet suites with breakfast, Wi-Fi, and easy access to Maitama and Wuse.',
    badge: 'Free cancellation',
    city: 'Abuja',
  },
];

const PROPERTY_TYPES = [
  { label: 'Hotels', type: 'hotel', count: '540 options', img: 'https://images.pexels.com/photos/261102/pexels-photo-261102.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { label: 'Apartments', type: 'apartment', count: '1,100 options', img: 'https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { label: 'Shortlets', type: 'shortlet', count: '760 options', img: 'https://images.pexels.com/photos/2029670/pexels-photo-2029670.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { label: 'Villas', type: 'villa', count: '220 options', img: 'https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg?auto=compress&cs=tinysrgb&w=600' },
];

const todayStr = new Date().toISOString().split('T')[0];
const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];

export default function Home() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wishlisted, toggle } = useWishlist();
  const [showAuth, setShowAuth] = useState(false);

  const [cityInput, setCityInput] = useState(searchParams.get('city') || '');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [cityDropdown, setCityDropdown] = useState(false);
  const [featured, setFeatured] = useState<Property[]>([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);

  const fetchFeatured = useCallback(async () => {
    if (!hasSupabaseConfig) {
      setFeatured(SAMPLE_PROPERTIES);
      setFeaturedLoading(false);
      return;
    }

    try {
      const { data } = await supabase
        .from('properties')
        .select('*, profiles(full_name, host_tier)')
        .eq('status', 'approved')
        .eq('is_paused', false)
        .order('commission_rate', { ascending: false })
        .order('avg_rating', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(6);
      setFeatured(data?.length ? data : SAMPLE_PROPERTIES);
    } catch {
      setFeatured(SAMPLE_PROPERTIES);
    }
    setFeaturedLoading(false);
  }, []);

  useEffect(() => { fetchFeatured(); }, [fetchFeatured]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (cityInput) params.set('city', cityInput);
    if (checkIn) params.set('checkIn', checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    if (guests > 1) params.set('guests', String(guests));
    navigate(`/search?${params.toString()}`);
  };

  const handleWishlist = async (propertyId: string) => {
    if (!user) { setShowAuth(true); return; }
    await toggle(propertyId);
  };

  return (
    <div className="home-page">
      {/* HERO */}
      <section className="hero" style={{ backgroundImage: `url(${HERO_BG})` }}>
        <div className="hero-overlay" />
        <div className="hero-content">
          <div className="booking-tabs" aria-label="Travel categories">
            {TRAVEL_TABS.map(({ label, icon: Icon, active }) => (
              <button key={label} className={`booking-tab ${active ? 'active' : ''}`}>
                <Icon size={17} />
                {label}
              </button>
            ))}
          </div>

          <span className="hero-kicker">Nigeria's hotel, apartment, and shortlet marketplace</span>
          <h1>Find your next stay<br /><span className="hero-accent">anywhere in Nigeria</span></h1>
          <p>Compare verified hotels, apartments, villas, airport taxis, and attractions across Lagos, Abuja, Port Harcourt, Ibadan, Enugu, Calabar, and beyond.</p>

          <div className="search-widget">
            <div className="sw-field sw-city" onClick={() => setCityDropdown(true)}>
              <label><MapPin size={13} /> Destination</label>
              <input
                type="text"
                placeholder="Where in Nigeria?"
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
            <div className="sw-divider" />
            <div className="sw-field">
              <label><Calendar size={13} /> Check In</label>
              <input type="date" value={checkIn} min={todayStr} onChange={e => setCheckIn(e.target.value)} />
            </div>
            <div className="sw-divider" />
            <div className="sw-field">
              <label><Calendar size={13} /> Check Out</label>
              <input type="date" value={checkOut} min={checkIn || tomorrowStr} onChange={e => setCheckOut(e.target.value)} />
            </div>
            <div className="sw-divider" />
            <div className="sw-field sw-guests">
              <label><Users size={13} /> Guests</label>
              <div className="guests-inline">
                <button type="button" onClick={() => setGuests(Math.max(1, guests - 1))}>−</button>
                <span>{guests} {guests === 1 ? 'Guest' : 'Guests'}</span>
                <button type="button" onClick={() => setGuests(Math.min(20, guests + 1))}>+</button>
              </div>
            </div>
            <button className="sw-search-btn" onClick={handleSearch}>
              <Search size={18} /><span>Search</span>
            </button>
          </div>

          <div className="hero-assurance-row">
            <span><ShieldCheck size={15} /> Verified Nigerian hosts</span>
            <span><Tag size={15} /> Transparent NGN pricing</span>
            <span><Clock3 size={15} /> 24/7 local support</span>
          </div>

          <div className="quick-cities">
            {['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Enugu'].map(c => (
              <button key={c} className="quick-city-chip" onClick={() => navigate(`/search?city=${encodeURIComponent(c)}`)}>{c}</button>
            ))}
          </div>
        </div>
      </section>

      {/* VALUE PROPS */}
      <section className="value-props-section">
        <div className="container">
          <div className="value-props-grid">
            <div className="value-prop">
              <div className="vp-icon"><ShieldCheck size={26} /></div>
              <h3>Verified stays</h3>
              <p>Host profiles, property photos, and listing details are reviewed so guests can book with confidence.</p>
            </div>
            <div className="value-prop">
              <div className="vp-icon"><BadgeDollarSign size={26} /></div>
              <h3>Pay in naira</h3>
              <p>Compare nightly prices in NGN with Paystack and pay-at-property options built for Nigerian trips.</p>
            </div>
            <div className="value-prop">
              <div className="vp-icon"><Headphones size={26} /></div>
              <h3>Local support</h3>
              <p>Get help with stays, arrivals, taxis, and host questions from a Nigeria-focused support experience.</p>
            </div>
          </div>
        </div>
      </section>

      {/* DEALS */}
      <section className="section deals-section" id="deals">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2>Offers for your next Nigerian trip</h2>
              <p>Booking-style deals for weekends, work trips, family breaks, and long stays</p>
            </div>
          </div>
          <div className="deals-grid">
            {DEALS.map(deal => (
              <button key={deal.title} className="deal-card" onClick={() => navigate(`/search?city=${encodeURIComponent(deal.city)}`)}>
                <span className="deal-badge">{deal.badge}</span>
                <h3>{deal.title}</h3>
                <p>{deal.copy}</p>
                <span className="deal-link">Explore deals <ArrowRight size={14} /></span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* POPULAR DESTINATIONS */}
      <section className="section destinations-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2>Trending destinations in Nigeria</h2>
              <p>Book shortlets, hotels, apartments, and villas in high-demand cities</p>
            </div>
            <button className="view-all-btn" onClick={() => navigate('/search')}>
              View all stays <ArrowRight size={15} />
            </button>
          </div>
          <div className="cities-grid">
            {CITY_CARDS.map(({ name, img, desc, stays }) => (
              <button key={name} className="city-card"
                onClick={() => navigate(`/search?city=${encodeURIComponent(name)}`)}
                style={{ backgroundImage: `url(${img})` }}>
                <div className="city-overlay" />
                <div className="city-card-body">
                  <span className="city-name">{name}</span>
                  <span className="city-desc">{desc}</span>
                  <span className="city-count">{stays}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* BROWSE BY TYPE */}
      <section className="section property-types-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2>Browse by property type</h2>
              <p>Choose the stay that fits your Nigeria travel style</p>
            </div>
          </div>
          <div className="property-type-grid">
            {PROPERTY_TYPES.map(({ label, type, count, img }) => (
              <button key={type} className="property-type-card" onClick={() => navigate(`/search?type=${type}`)}>
                <img src={img} alt={label} />
                <strong>{label}</strong>
                <span>{count}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED STAYS */}
      <section className="section featured-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2>Homes guests love</h2>
              <p>Highly rated Nigerian stays with strong reviews and useful amenities</p>
            </div>
            <button className="view-all-btn" onClick={() => navigate('/search')}>
              View all stays <ArrowRight size={15} />
            </button>
          </div>
          {featuredLoading ? (
            <div className="loading-grid">{[1,2,3].map(i => <div key={i} className="skeleton-card" />)}</div>
          ) : featured.length > 0 ? (
            <div className="properties-grid">
              {featured.map(p => (
                <PropertyCard key={p.id} property={p}
                  isWishlisted={wishlisted.has(p.id)}
                  onWishlist={handleWishlist}
                />
              ))}
            </div>
          ) : (
            <div className="empty-state-light">
              <div className="empty-icon">🏡</div>
              <p>No featured properties yet. Check back later!</p>
            </div>
          )}
        </div>
      </section>

      {/* ATTRACTIONS */}
      <section className="attractions-section section" id="attractions">
        <div className="container">
          <div className="attractions-inner">
            <div className="attractions-text">
              <span className="section-eyebrow">Attractions</span>
              <h2>Do more than book a room.</h2>
              <p>Bundle your stay with attraction ideas across Nigeria - from Zuma Rock and Lekki beaches to Olumo Rock, Obudu Ranch, museums, food tours, and nightlife.</p>
              <div className="attractions-stats">
                <div className="a-stat"><strong>500+</strong><span>Things to do</span></div>
                <div className="a-stat"><strong>36</strong><span>States covered</span></div>
              </div>
              <button className="btn-primary" onClick={() => navigate('/search')}>
                Explore Attractions <ArrowRight size={15} />
              </button>
            </div>
            <div className="attractions-grid-right">
              {ATTRACTIONS.map(a => (
                <div key={a.name} className="attraction-card" style={{ backgroundImage: `url(${a.img})` }}>
                  <div className="attraction-overlay" />
                  <div className="attraction-body"><h4>{a.name}</h4><p>{a.city}</p></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* AIRPORT TAXIS */}
      <section className="taxi-section section" id="taxis">
        <div className="container">
          <div className="taxi-inner">
            <div className="taxi-icon-wrap"><Car size={48} /></div>
            <div className="taxi-text">
              <span className="section-eyebrow">Reliable airport taxis</span>
              <h2>Land, ride, and check in without stress.</h2>
              <p>Book a verified, safe, and professional airport taxi in advance. Available at all major Nigerian airports including MMIA Lagos and Nnamdi Azikiwe Abuja.</p>
              <button className="btn-primary btn-lg" id="contact">Book a Taxi <ArrowRight size={15} /></button>
            </div>
            <div className="taxi-airports">
              {['Lagos (MMIA)', 'Abuja (NAI)', 'Port Harcourt (PHIA)', 'Enugu (AEIA)', 'Kano (AMIA)'].map(a => (
                <div key={a} className="airport-tag"><ChevronRight size={12} /> {a}</div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* HOST CTA */}
      <section className="host-cta-section section">
        <div className="container">
          <div className="host-cta-inner">
            <div className="host-cta-bg" style={{ backgroundImage: `url(https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=1200)` }}>
              <div className="host-cta-overlay" />
              <div className="host-cta-content">
                <h2>List your property where Nigerian travelers search.</h2>
                <p>Join hotels, apartment owners, and shortlet hosts earning more through verified listings, flexible payments, reviews, and boosted placement.</p>
                <button className="btn-white btn-lg" onClick={() => navigate('/host')}>
                  Start Hosting Today <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      {showAuth && <AuthModal onClose={() => setShowAuth(false)} defaultMode="signup" />}
    </div>
  );
}
