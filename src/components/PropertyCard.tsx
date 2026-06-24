import { Link } from 'react-router-dom';
import { MapPin, Star, Users, Bed, Bath, Heart } from 'lucide-react';
import { Property, tierFromRate } from '../types';

interface PropertyCardProps {
  property: Property;
  isWishlisted?: boolean;
  onWishlist?: (id: string) => void;
}

const FALLBACK = 'https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&w=800';

const TIER_LABELS: Record<string, { label: string; cls: string }> = {
  elite_plus: { label: 'Sponsored', cls: 'boost-sponsored' },
  elite:      { label: 'Featured',  cls: 'boost-featured' },
  premium:    { label: 'Premium',   cls: 'boost-premium' },
};

export default function PropertyCard({ property, isWishlisted, onWishlist }: PropertyCardProps) {
  const tier = tierFromRate(property.commission_rate ?? 5);
  const boostInfo = TIER_LABELS[tier];

  return (
    <div className="property-card-wrapper">
      <Link to={`/property/${property.id}`} className="property-card">
        <div className="card-image-wrap">
          <img
            src={property.image_url || FALLBACK}
            alt={property.title}
            className="card-image"
            onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }}
          />
          <span className="card-type-badge">{property.property_type}</span>
          {boostInfo && (
            <span className={`boost-badge ${boostInfo.cls}`}>{boostInfo.label}</span>
          )}
        </div>

        <div className="card-body">
          <div className="card-location">
            <MapPin size={13} />
            <span>{property.city}, Nigeria</span>
          </div>
          <h3 className="card-title">{property.title}</h3>

          <div className="card-meta">
            <span className="card-meta-item"><Bed size={13} /> {property.bedrooms} bed</span>
            <span className="card-meta-item"><Bath size={13} /> {property.bathrooms} bath</span>
            <span className="card-meta-item"><Users size={13} /> {property.max_guests} max</span>
          </div>

          {property.amenities?.length > 0 && (
            <div className="card-amenities">
              {property.amenities.slice(0, 3).map(a => (
                <span key={a} className="amenity-tag">{a}</span>
              ))}
              {property.amenities.length > 3 && (
                <span className="amenity-tag">+{property.amenities.length - 3}</span>
              )}
            </div>
          )}

          <div className="card-footer">
            <div className="card-price">
              <span className="price-amount">₦{property.price_per_night.toLocaleString()}</span>
              <span className="price-per">/night</span>
            </div>
            <div className="card-rating">
              <Star size={13} fill={property.avg_rating > 0 ? '#F5A623' : 'none'} stroke="#F5A623" />
              <span>
                {property.avg_rating > 0
                  ? `${property.avg_rating.toFixed(1)} (${property.review_count})`
                  : 'New'}
              </span>
            </div>
          </div>
        </div>
      </Link>

      {onWishlist && (
        <button
          className={`wishlist-btn ${isWishlisted ? 'saved' : ''}`}
          onClick={e => { e.preventDefault(); onWishlist(property.id); }}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
        >
          <Heart size={16} fill={isWishlisted ? 'currentColor' : 'none'} />
        </button>
      )}
    </div>
  );
}
