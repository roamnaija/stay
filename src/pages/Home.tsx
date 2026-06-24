import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, MapPin, Calendar, Users, ShieldCheck, BadgeDollarSign, Headphones, ArrowRight, Car, ChevronRight, Star } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Property } from '../types';
import PropertyCard from '../components/PropertyCard';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../hooks/useWishlist';

const CITIES = ['Lagos', 'Abuja', 'Port Harcourt', 'Ibadan', 'Enugu', 'Kano', 'Abeokuta', 'Calabar', 'Warri', 'Benin City'];
const HERO_BG = 'https://images.pexels.com/photos/2477839/pexels-photo-2477839.jpeg?auto=compress&cs=tinysrgb&w=1600';

const CITY_CARDS = [
  { name: 'Lagos',         img: 'https://images.pexels.com/photos/1707822/pexels-photo-1707822.jpeg?auto=compress&cs=tinysrgb&w=600',  desc: 'The megacity that never sleeps' },
  { name: 'Abuja',         img: 'https://images.pexels.com/photos/417192/pexels-photo-417192.jpeg?auto=compress&cs=tinysrgb&w=600',    desc: "Nigeria's pristine capital" },
  { name: 'Port Harcourt', img: 'https://images.pexels.com/photos/259588/pexels-photo-259588.jpeg?auto=compress&cs=tinysrgb&w=600',    desc: 'Garden city of the south' },
  { name: 'Ibadan',        img: 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=600',   desc: 'The ancient Yoruba city' },
  { name: 'Enugu',         img: 'https://images.pexels.com/photos/2029722/pexels-photo-2029722.jpeg?auto=compress&cs=tinysrgb&w=600',   desc: 'Coal city of the east' },
  { name: 'Calabar',       img: 'https://images.pexels.com/photos/261169/pexels-photo-261169.jpeg?auto=compress&cs=tinysrgb&w=600',     desc: "Nigeria's tourism capital" },
];

const ATTRACTIONS = [
  { name: 'Zuma Rock',   city: 'Abuja',    img: 'https://images.pexels.com/photos/2844474/pexels-photo-2844474.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { name: 'Lekki Beach', city: 'Lagos',    img: 'https://images.pexels.com/photos/1707822/pexels-photo-1707822.jpeg?auto=compress&cs=tinysrgb&w=600' },
  { name: 'Olumo Rock',  city: 'Abeokuta', img: 'https://images.pexels.com/photos/164595/pexels-photo-164595.jpeg?auto=compress&cs=tinysrgb&w=600'   },
  { name: 'Obudu Ranch', city: 'Cross River', img: 'https://images.pexels.com/photos/2029722/pexels-photo-2029722.jpeg?auto=compress&cs=tinysrgb&w=600' },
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
    const { data } = await supabase
      .from('properties')
      .select('*, profiles(full_name, host_tier)')
      .eq('status', 'approved')
      .eq('is_paused', false)
      .order('commission_rate', { ascending: false })
      .order('avg_rating', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6);
    setFeatured(data || []);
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
          <h1>Experience Nigeria<br /><span className="hero-accent">Like a Local</span></h1>
          <p>From the bustling streets of Lagos to the serene hills of Enugu, find the perfect stay for your next Nigerian adventure.</p>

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
                  {CITIES.filter(c => c.toLowerCase().includes(cityInput.toLowerCase()) || !cityInput).map(c => (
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
              <h3>Verified Hosts</h3>
              <p>Every property and host on our platform is thoroughly vetted for your peace of mind.</p>
            </div>
            <div className="value-prop">
              <div className="vp-icon"><BadgeDollarSign size={26} /></div>
              <h3>Best Price Guarantee</h3>
              <p>We ensure you get the best value for your money with competitive pricing on all bookings.</p>
            </div>
            <div className="value-prop">
              <div className="vp-icon"><Headphones size={26} /></div>
              <h3>Local Support</h3>
              <p>Our Lagos-based team is available 24/7 to assist with your inquiries and travel needs.</p>
            </div>
          </div>
        </div>
      </section>

      {/* POPULAR DESTINATIONS */}
      <section className="section destinations-section">
        <div className="container">
          <div className="section-header-row">
            <div>
              <h2>Popular destinations in Nigeria</h2>
              <p>Handpicked properties with exceptional reviews</p>
            </div>
            <button className="view-all-btn" onClick={() => navigate('/search')}>
              View all stays <ArrowRight size={15} />
            </button>
          </div>
          <div className="cities-grid">
            {CITY_CARDS.map(({ name, img, desc }) => (
              <button key={name} className="city-card"
                onClick={() => navigate(`/search?city=${encodeURIComponent(name)}`)}
                style={{ backgroundImage: `url(${img})` }}>
                <div className="city-overlay" />
                <div className="city-card-body">
                  <span className="city-name">{name}</span>
                  <span className="city-desc">{desc}</span>
                </div>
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
              <h2>Featured Stays</h2>
              <p>Top-rated properties across Nigeria</p>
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
              <h2>Discover the beauty of Nigeria.</h2>
              <p>From the majestic Zuma Rock in Abuja to the pristine beaches of Lagos, our curated attraction centers offer a window into the soul of Africa's Giant.</p>
              <div className="attractions-stats">
                <div className="a-stat"><strong>500+</strong><span>Verified Sites</span></div>
                <div className="a-stat"><strong>36</strong><span>States Covered</span></div>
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
              <span className="section-eyebrow">Reliable Airport Taxis</span>
              <h2>Don't worry about finding a ride when you land.</h2>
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
                <h2>Ready to host your space in Nigeria?</h2>
                <p>Join thousands of hosts earning extra income by sharing their beautiful Nigerian properties with travelers from around the world.</p>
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
