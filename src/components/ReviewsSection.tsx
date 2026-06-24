import { useState, useEffect } from 'react';
import { Star, ThumbsUp, MapPin, Sparkles } from 'lucide-react';
import { hasSupabaseConfig, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { PropertyReview } from '../types';
import { format } from 'date-fns';

interface ReviewsSectionProps {
  propertyId: string;
  eligibleBookingId?: string;
}

function StarPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="star-picker">
      {[1,2,3,4,5].map(i => (
        <button
          key={i}
          type="button"
          onMouseEnter={() => setHovered(i)}
          onMouseLeave={() => setHovered(0)}
          onClick={() => onChange(i)}
        >
          <Star
            size={22}
            fill={(hovered || value) >= i ? '#F5A623' : 'none'}
            stroke={(hovered || value) >= i ? '#F5A623' : '#d1d1c8'}
          />
        </button>
      ))}
    </div>
  );
}

export default function ReviewsSection({ propertyId, eligibleBookingId }: ReviewsSectionProps) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<PropertyReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [rating, setRating] = useState(5);
  const [cleanlinessRating, setCleanlinessRating] = useState(5);
  const [locationRating, setLocationRating] = useState(5);
  const [valueRating, setValueRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    if (!hasSupabaseConfig) {
      setReviews([]);
      setLoading(false);
      return;
    }

    async function fetchReviews() {
      try {
        const { data } = await supabase
          .from('property_reviews')
          .select('*, profiles(full_name)')
          .eq('property_id', propertyId)
          .order('created_at', { ascending: false });

        if (active) setReviews(data || []);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchReviews();
    return () => { active = false; };
  }, [propertyId, submitted]);

  const avg = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError('');
    const { error: err } = await supabase.from('property_reviews').insert({
      property_id: propertyId,
      booking_id: eligibleBookingId || null,
      guest_id: user.id,
      rating,
      cleanliness_rating: cleanlinessRating,
      location_rating: locationRating,
      value_rating: valueRating,
      comment: comment.trim() || null,
    });
    if (err) { setError(err.message); setSubmitting(false); return; }
    setSubmitted(true);
    setShowForm(false);
    setComment('');
    setSubmitting(false);
  };

  return (
    <div className="reviews-section">
      <div className="reviews-header">
        <div className="reviews-title-row">
          <h3>
            {avg ? (
              <><Star size={18} fill="#F5A623" stroke="#F5A623" /> {avg} · {reviews.length} review{reviews.length !== 1 ? 's' : ''}</>
            ) : (
              'Guest Reviews'
            )}
          </h3>
          {eligibleBookingId && !submitted && (
            <button className="write-review-btn" onClick={() => setShowForm(!showForm)}>
              {showForm ? 'Cancel' : '✍️ Write a Review'}
            </button>
          )}
        </div>

        {avg && (
          <div className="rating-breakdown">
            <div className="rb-stat"><ThumbsUp size={13} /> Cleanliness</div>
            <div className="rb-stat"><MapPin size={13} /> Location</div>
            <div className="rb-stat"><Sparkles size={13} /> Value</div>
          </div>
        )}
      </div>

      {showForm && (
        <form className="review-form" onSubmit={handleSubmit}>
          <h4>Share your experience</h4>
          {error && <div className="alert-error">{error}</div>}

          <div className="form-group">
            <label>Overall Rating *</label>
            <StarPicker value={rating} onChange={setRating} />
          </div>

          <div className="sub-ratings-row">
            <div className="form-group">
              <label>Cleanliness</label>
              <StarPicker value={cleanlinessRating} onChange={setCleanlinessRating} />
            </div>
            <div className="form-group">
              <label>Location</label>
              <StarPicker value={locationRating} onChange={setLocationRating} />
            </div>
            <div className="form-group">
              <label>Value</label>
              <StarPicker value={valueRating} onChange={setValueRating} />
            </div>
          </div>

          <div className="form-group">
            <label>Your Review (optional)</label>
            <textarea
              rows={4}
              placeholder="Tell future guests what you loved about this property..."
              value={comment}
              onChange={e => setComment(e.target.value)}
            />
          </div>

          <button type="submit" className="btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="reviews-loading">Loading reviews...</div>
      ) : reviews.length === 0 ? (
        <div className="no-reviews">
          <Star size={32} />
          <p>No reviews yet. Be the first to review this property!</p>
        </div>
      ) : (
        <div className="reviews-list">
          {reviews.map(r => {
            const guest = r.profiles as any;
            const firstName = guest?.full_name?.split(' ')[0] || 'Guest';
            const lastInitial = guest?.full_name?.split(' ')[1]?.[0] || '';
            return (
              <div key={r.id} className="review-card">
                <div className="review-card-header">
                  <div className="reviewer-avatar">
                    {firstName[0]?.toUpperCase()}
                  </div>
                  <div>
                    <strong>{firstName} {lastInitial}.</strong>
                    <span className="review-date">
                      {format(new Date(r.created_at), 'MMMM yyyy')}
                    </span>
                  </div>
                  <div className="review-stars-display">
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} size={13}
                        fill={i <= r.rating ? '#F5A623' : 'none'}
                        stroke={i <= r.rating ? '#F5A623' : '#d1d1c8'}
                      />
                    ))}
                  </div>
                </div>
                {r.comment && <p className="review-comment">{r.comment}</p>}
                {(r.cleanliness_rating || r.location_rating || r.value_rating) && (
                  <div className="review-sub-ratings">
                    {r.cleanliness_rating && <span>Cleanliness: {r.cleanliness_rating}/5</span>}
                    {r.location_rating && <span>Location: {r.location_rating}/5</span>}
                    {r.value_rating && <span>Value: {r.value_rating}/5</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
