import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, CheckCircle, Clock, XCircle, Star, Award } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Booking } from '../types';
import Footer from '../components/Footer';
import ReviewsSection from '../components/ReviewsSection';

const FALLBACK = 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=400';

export default function MyBookings() {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedReview, setExpandedReview] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) { navigate('/'); return; }
    if (user) {
      supabase
        .from('bookings')
        .select('*, properties(title, city, image_url, price_per_night, id)')
        .eq('guest_id', user.id)
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          setBookings(data || []);
          setLoading(false);
        });
    }
  }, [user, authLoading, navigate]);

  if (authLoading || loading) return (
    <div className="dashboard-loading">
      <div className="loading-spinner" />
      <p>Loading your bookings...</p>
    </div>
  );

  return (
    <div className="dashboard-page">
      <div className="dashboard-header-band">
        <div className="container">
          <div className="dashboard-header-content">
            <div>
              <h1>My Bookings</h1>
              <p>All your confirmed and past stays</p>
            </div>
            {profile && profile.roam_points > 0 && (
              <div className="roam-points-display">
                <Award size={20} />
                <div>
                  <span className="rp-value">{profile.roam_points}</span>
                  <span className="rp-label">RoamPoints</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="container dashboard-body">
        {bookings.length === 0 ? (
          <div className="empty-dash">
            <Calendar size={40} />
            <h3>No bookings yet</h3>
            <p>When you book a stay, it'll show up here</p>
            <button className="btn-primary" onClick={() => navigate('/')}>Explore Properties</button>
          </div>
        ) : (
          <div className="my-bookings-grid">
            {bookings.map(b => {
              const prop = b.properties as any;
              const isCompleted = b.status === 'confirmed';
              const isReviewExpanded = expandedReview === b.id;
              return (
                <div key={b.id} className="my-booking-card">
                  <img
                    src={prop?.image_url || FALLBACK}
                    alt={prop?.title}
                    onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }}
                  />
                  <div className="my-booking-body">
                    <div className="my-booking-top">
                      <h3>{prop?.title}</h3>
                      <span className={`status-pill status-${b.status}`}>
                        {b.status === 'confirmed' ? <CheckCircle size={11} /> : b.status === 'pending' ? <Clock size={11} /> : <XCircle size={11} />}
                        {b.status}
                      </span>
                    </div>
                    <div className="my-booking-location"><MapPin size={13} />{prop?.city}, Nigeria</div>
                    <div className="my-booking-dates">
                      <Calendar size={13} />
                      {b.check_in} → {b.check_out}
                    </div>
                    {b.payment_method && (
                      <div className="my-booking-payment">
                        {b.payment_method === 'pay_at_property' ? '💵 Pay at property' : '💳 Paid online'}
                      </div>
                    )}
                    <div className="my-booking-footer">
                      <strong>₦{b.total_price.toLocaleString()}</strong>
                      {b.payment_reference && <span className="booking-ref">Ref: {b.payment_reference}</span>}
                    </div>
                    {isCompleted && prop?.id && (
                      <button
                        className="leave-review-btn"
                        onClick={() => setExpandedReview(isReviewExpanded ? null : b.id)}
                      >
                        <Star size={14} />
                        {isReviewExpanded ? 'Hide Review' : 'Leave a Review'}
                      </button>
                    )}
                  </div>
                  {isReviewExpanded && prop?.id && (
                    <div className="my-booking-review-section">
                      <ReviewsSection propertyId={prop.id} eligibleBookingId={b.id} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
