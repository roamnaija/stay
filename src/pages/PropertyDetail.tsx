import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Users, Bed, Bath, Wifi, Tv, Car, Waves, Wind, ChevronLeft, Calendar, Star, CheckCircle, Heart, Phone, Mail, User } from 'lucide-react';
import { format, differenceInDays, addDays } from 'date-fns';
import { hasSupabaseConfig, supabase } from '../lib/supabase';
import { Property, PaymentMethod, tierFromRate } from '../types';
import { useAuth } from '../contexts/AuthContext';
import AuthModal from '../components/AuthModal';
import Footer from '../components/Footer';
import ReviewsSection from '../components/ReviewsSection';
import { useWishlist } from '../hooks/useWishlist';
import { SAMPLE_PROPERTIES } from '../data/mockProperties';

const AMENITY_ICONS: Record<string, React.ReactNode> = {
  WiFi: <Wifi size={16} />,
  TV: <Tv size={16} />,
  Parking: <Car size={16} />,
  Pool: <Waves size={16} />,
  AC: <Wind size={16} />,
};

const FALLBACK = 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=1200';

function genRef() {
  return 'RN-' + Math.random().toString(36).substring(2, 10).toUpperCase();
}

interface BookingConfirmation {
  ref: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  total: number;
  guestName: string;
  paymentMethod: PaymentMethod;
}

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { wishlisted, toggle } = useWishlist();

  const [property, setProperty] = useState<Property | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [guests, setGuests] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pay_at_property');
  const [showAuth, setShowAuth] = useState(false);
  const [bookingConfirm, setBookingConfirm] = useState<BookingConfirmation | null>(null);
  const [bookingError, setBookingError] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [eligibleBookingId, setEligibleBookingId] = useState<string | undefined>();

  // Guest fields (shown when not logged in)
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');

  const today = format(new Date(), 'yyyy-MM-dd');
  const tomorrow = format(addDays(new Date(), 1), 'yyyy-MM-dd');

  useEffect(() => {
    if (!id) return;
    let active = true;

    const sampleProperty = SAMPLE_PROPERTIES.find(item => item.id === id);
    if (!hasSupabaseConfig) {
      setProperty(sampleProperty || null);
      setLoading(false);
      return;
    }

    async function fetchProperty() {
      try {
        const { data } = await supabase
          .from('properties')
          .select('*, profiles(full_name, host_tier, total_guests_received)')
          .eq('id', id)
          .eq('status', 'approved')
          .maybeSingle();

        if (active) setProperty(data || sampleProperty || null);
      } catch {
        if (active) setProperty(sampleProperty || null);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchProperty();
    return () => { active = false; };
  }, [id]);

  // Check if logged-in user has a completed booking they can review
  useEffect(() => {
    if (!user || !id) return;
    supabase
      .from('bookings')
      .select('id')
      .eq('property_id', id)
      .eq('guest_id', user.id)
      .eq('status', 'confirmed')
      .limit(1)
      .then(({ data }) => {
        if (data && data.length > 0) setEligibleBookingId(data[0].id);
      });
  }, [user, id]);

  const nights = checkIn && checkOut ? differenceInDays(new Date(checkOut), new Date(checkIn)) : 0;
  const total = nights * (property?.price_per_night || 0);

  const validateBooking = (): string | null => {
    if (!checkIn || !checkOut) return 'Please select check-in and check-out dates';
    if (nights <= 0) return 'Check-out must be after check-in';
    if (!user) {
      if (!guestName.trim()) return 'Please enter your name';
      if (!guestEmail.trim()) return 'Please enter your email';
      if (!guestPhone.trim()) return 'Please enter your phone number';
    }
    return null;
  };

  const handleBookNow = async () => {
    if (!property) return;

    const err = validateBooking();
    if (err) { setBookingError(err); return; }
    setBookingError('');
    setBookingLoading(true);

    const ref = genRef();

    if (!hasSupabaseConfig || property.id.startsWith('sample-')) {
      setBookingConfirm({
        ref,
        checkIn,
        checkOut,
        nights,
        total,
        guestName: user ? (profile?.full_name || '') : guestName.trim(),
        paymentMethod,
      });
      setBookingLoading(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const bookingData: Record<string, unknown> = {
      property_id: id,
      check_in: checkIn,
      check_out: checkOut,
      guests_count: guests,
      total_price: total,
      status: 'confirmed',
      payment_method: paymentMethod,
      payment_reference: ref,
    };

    if (user) {
      bookingData.guest_id = user.id;
    } else {
      bookingData.guest_name = guestName.trim();
      bookingData.guest_email = guestEmail.trim();
      bookingData.guest_phone = guestPhone.trim();
    }

    const { data: inserted, error } = await supabase
      .from('bookings')
      .insert(bookingData)
      .select('id')
      .single();

    if (error) {
      setBookingError('Booking failed: ' + error.message);
      setBookingLoading(false);
      return;
    }

    // Award RoamPoints for authenticated bookings (1 point per ₦1,000)
    if (user) {
      const points = Math.floor(total / 1000);
      if (points > 0) {
        await supabase.rpc('increment_roam_points', { user_id: user.id, points });
      }
      setEligibleBookingId(inserted?.id);
    }

    setBookingConfirm({
      ref,
      checkIn,
      checkOut,
      nights,
      total,
      guestName: user ? (profile?.full_name || '') : guestName.trim(),
      paymentMethod,
    });
    setBookingLoading(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleWishlist = () => {
    if (!user) { setShowAuth(true); return; }
    if (id) toggle(id);
  };

  if (loading) return (
    <div className="detail-loading">
      <div className="loading-spinner" />
      <p>Loading property...</p>
    </div>
  );

  if (!property) return (
    <div className="detail-not-found">
      <div className="empty-icon">🏚️</div>
      <h2>Property not found</h2>
      <p>This listing may have been removed or is pending approval.</p>
      <button className="btn-primary" onClick={() => navigate('/')}>Back to Home</button>
    </div>
  );

  const tier = tierFromRate(property.commission_rate ?? 5);
  const isWishlisted = id ? wishlisted.has(id) : false;

  if (bookingConfirm) {
    return (
      <div className="detail-page">
        <div className="container">
          <div className="booking-confirmed-wrap">
            <div className="booking-confirmed-widget">
              <div className="bc-icon-circle">
                <CheckCircle size={40} />
              </div>
              <h2>Booking Confirmed!</h2>
              <p className="bc-subtitle">
                {bookingConfirm.paymentMethod === 'pay_at_property'
                  ? 'Your reservation is secured. Pay when you arrive.'
                  : 'Payment processed successfully!'}
              </p>
              <div className="bc-ref">
                <span className="bc-ref-label">Booking Reference</span>
                <span className="bc-ref-value">{bookingConfirm.ref}</span>
              </div>
              <div className="bc-details">
                <div className="bc-detail-row">
                  <span>Property</span>
                  <strong>{property.title}</strong>
                </div>
                <div className="bc-detail-row">
                  <span>Guest</span>
                  <strong>{bookingConfirm.guestName || 'Guest'}</strong>
                </div>
                <div className="bc-detail-row">
                  <span>Check-in</span>
                  <strong>{bookingConfirm.checkIn}</strong>
                </div>
                <div className="bc-detail-row">
                  <span>Check-out</span>
                  <strong>{bookingConfirm.checkOut}</strong>
                </div>
                <div className="bc-detail-row">
                  <span>{bookingConfirm.nights} night{bookingConfirm.nights > 1 ? 's' : ''}</span>
                  <strong className="bc-total">₦{bookingConfirm.total.toLocaleString()}</strong>
                </div>
              </div>
              {bookingConfirm.paymentMethod === 'pay_at_property' && (
                <div className="bc-payment-note">
                  <span className="bc-payment-icon">💵</span>
                  <div>
                    <strong>₦{bookingConfirm.total.toLocaleString()} to pay on arrival</strong>
                    <p>Cash or POS accepted at the property. Please show this reference to the host.</p>
                  </div>
                </div>
              )}
              {user && (
                <div className="bc-points-note">
                  <span>🏆</span>
                  <span>You earned <strong>{Math.floor(bookingConfirm.total / 1000)} RoamPoints</strong> for this booking!</span>
                </div>
              )}
              <div className="bc-actions">
                <button className="btn-primary" onClick={() => navigate('/bookings')}>View My Bookings</button>
                <button className="btn-outline" onClick={() => navigate('/')}>Back to Home</button>
              </div>
            </div>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="detail-page">
      <div className="container">
        <button className="back-btn" onClick={() => navigate(-1)}>
          <ChevronLeft size={18} /> Back to results
        </button>

        <div className="detail-hero">
          <img
            src={property.image_url || FALLBACK}
            alt={property.title}
            className="detail-hero-img"
            onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }}
          />
          <span className="detail-type-badge">{property.property_type}</span>
          {tier !== 'standard' && (
            <span className={`detail-boost-badge boost-${tier}`}>
              {tier === 'elite_plus' ? 'Sponsored' : tier === 'elite' ? 'Featured' : 'Premium'}
            </span>
          )}
          <button
            className={`detail-wishlist-btn ${isWishlisted ? 'saved' : ''}`}
            onClick={handleWishlist}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          >
            <Heart size={20} fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div className="detail-layout">
          <div className="detail-info">
            <div className="detail-location">
              <MapPin size={15} />
              <span>{property.city}, Nigeria</span>
            </div>
            <h1 className="detail-title">{property.title}</h1>

            <div className="detail-meta-row">
              <span><Bed size={15} /> {property.bedrooms} Bedroom{property.bedrooms > 1 ? 's' : ''}</span>
              <span><Bath size={15} /> {property.bathrooms} Bathroom{property.bathrooms > 1 ? 's' : ''}</span>
              <span><Users size={15} /> Up to {property.max_guests} Guests</span>
            </div>

            {property.avg_rating > 0 && (
              <div className="detail-rating-row">
                {[1,2,3,4,5].map(i => (
                  <Star key={i} size={16}
                    fill={i <= Math.round(property.avg_rating) ? '#F5A623' : 'none'}
                    stroke="#F5A623"
                  />
                ))}
                <span className="rating-score">{property.avg_rating.toFixed(1)}</span>
                <span className="rating-count">({property.review_count} review{property.review_count !== 1 ? 's' : ''})</span>
              </div>
            )}

            <hr className="detail-divider" />

            <div className="detail-section">
              <h3>About this place</h3>
              <p className="detail-description">{property.description || 'A beautiful property in the heart of Nigeria.'}</p>
            </div>

            {property.address && (
              <div className="detail-section">
                <h3>Location</h3>
                <div className="detail-address">
                  <MapPin size={15} />
                  <span>{property.address}, {property.city}</span>
                </div>
              </div>
            )}

            {property.amenities && property.amenities.length > 0 && (
              <div className="detail-section">
                <h3>Amenities</h3>
                <div className="amenities-grid">
                  {property.amenities.map(a => (
                    <div key={a} className="amenity-item">
                      <span className="amenity-icon">{AMENITY_ICONS[a] || <CheckCircle size={16} />}</span>
                      <span>{a}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="detail-section">
              <h3>Hosted by</h3>
              <div className="host-card">
                <div className="host-avatar">
                  {property.profiles?.full_name?.[0]?.toUpperCase() || 'H'}
                </div>
                <div>
                  <strong>{property.profiles?.full_name || 'Your Host'}</strong>
                  <p>Verified RoamNaija Host</p>
                  {(property.profiles as any)?.total_guests_received > 0 && (
                    <p className="host-guests-stat">
                      {(property.profiles as any).total_guests_received} guests hosted
                    </p>
                  )}
                </div>
              </div>
            </div>

            <hr className="detail-divider" />

            <ReviewsSection propertyId={property.id} eligibleBookingId={eligibleBookingId} />
          </div>

          <div className="detail-booking-widget">
            <div className="booking-card">
              <div className="booking-price">
                <span className="booking-amount">₦{property.price_per_night.toLocaleString()}</span>
                <span className="booking-per">/night</span>
              </div>

              <div className="booking-dates">
                <div className="date-field">
                  <label><Calendar size={13} /> Check-in</label>
                  <input type="date" value={checkIn} min={today} onChange={e => setCheckIn(e.target.value)} />
                </div>
                <div className="date-field">
                  <label><Calendar size={13} /> Check-out</label>
                  <input type="date" value={checkOut} min={checkIn || tomorrow} onChange={e => setCheckOut(e.target.value)} />
                </div>
              </div>

              <div className="guests-field">
                <label><Users size={13} /> Guests</label>
                <div className="guests-counter">
                  <button onClick={() => setGuests(Math.max(1, guests - 1))}>−</button>
                  <span>{guests}</span>
                  <button onClick={() => setGuests(Math.min(property.max_guests, guests + 1))}>+</button>
                </div>
                <span className="guests-max">Max {property.max_guests}</span>
              </div>

              {/* Guest details (anonymous booking) */}
              {!user && (
                <div className="guest-details-fields">
                  <p className="guest-fields-note">No account needed — just fill in your details:</p>
                  <div className="form-group">
                    <label><User size={13} /> Full Name *</label>
                    <input type="text" placeholder="Chukwuemeka Okafor"
                      value={guestName} onChange={e => setGuestName(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label><Mail size={13} /> Email *</label>
                    <input type="email" placeholder="you@email.com"
                      value={guestEmail} onChange={e => setGuestEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label><Phone size={13} /> Phone *</label>
                    <input type="tel" placeholder="+234 800 000 0000"
                      value={guestPhone} onChange={e => setGuestPhone(e.target.value)} />
                  </div>
                </div>
              )}

              {/* Payment method */}
              <div className="payment-method-section">
                <label className="pms-label">Payment Method</label>
                <div className="pms-options">
                  <button
                    type="button"
                    className={`pms-option ${paymentMethod === 'pay_at_property' ? 'active' : ''}`}
                    onClick={() => setPaymentMethod('pay_at_property')}
                  >
                    <span className="pms-icon">💵</span>
                    <span className="pms-text">
                      <strong>Pay at Property</strong>
                      <small>Cash or POS on arrival</small>
                    </span>
                    <span className="pms-check">{paymentMethod === 'pay_at_property' && <CheckCircle size={16} />}</span>
                  </button>
                  <button
                    type="button"
                    className="pms-option disabled"
                    disabled
                    title="Coming soon"
                  >
                    <span className="pms-icon">💳</span>
                    <span className="pms-text">
                      <strong>Pay Online</strong>
                      <small>Coming soon</small>
                    </span>
                    <span className="pms-badge-soon">Soon</span>
                  </button>
                </div>
              </div>

              {nights > 0 && (
                <div className="booking-breakdown">
                  <div className="breakdown-row">
                    <span>₦{property.price_per_night.toLocaleString()} × {nights} night{nights > 1 ? 's' : ''}</span>
                    <span>₦{total.toLocaleString()}</span>
                  </div>
                  <div className="breakdown-row">
                    <span>Service fee</span>
                    <span>₦0</span>
                  </div>
                  <hr />
                  <div className="breakdown-row total">
                    <strong>Total</strong>
                    <strong>₦{total.toLocaleString()}</strong>
                  </div>
                </div>
              )}

              {bookingError && <div className="booking-error">{bookingError}</div>}

              <button className="book-now-btn" onClick={handleBookNow} disabled={bookingLoading}>
                {bookingLoading ? 'Confirming...' : 'Reserve Now'}
              </button>

              {user && nights > 0 && (
                <p className="booking-points-hint">
                  🏆 Earn {Math.floor(total / 1000)} RoamPoints for this booking
                </p>
              )}

              {!user && (
                <p className="booking-signin-hint">
                  <button type="button" onClick={() => setShowAuth(true)} className="inline-link">Sign in</button>
                  {' '}to earn RoamPoints on this booking
                </p>
              )}

              <p className="booking-note">Free cancellation up to 48h before check-in</p>
            </div>
          </div>
        </div>
      </div>

      <Footer />

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} defaultMode="signin" />}
    </div>
  );
}
