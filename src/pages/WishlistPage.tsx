import { useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useWishlist } from '../hooks/useWishlist';
import PropertyCard from '../components/PropertyCard';
import Footer from '../components/Footer';

export default function WishlistPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { wishlistProperties, wishlisted, toggle, loading } = useWishlist();

  if (!user) {
    navigate('/');
    return null;
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-header-band">
        <div className="container">
          <div className="dashboard-header-content">
            <div>
              <h1>Saved Stays</h1>
              <p>Properties you've saved for later</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container dashboard-body">
        {loading ? (
          <div className="loading-grid">
            {[1,2,3].map(i => <div key={i} className="skeleton-card" />)}
          </div>
        ) : !wishlistProperties || wishlistProperties.length === 0 ? (
          <div className="empty-dash">
            <Heart size={40} />
            <h3>No saved stays yet</h3>
            <p>Tap the heart icon on any property to save it here</p>
            <button className="btn-primary" onClick={() => navigate('/search')}>Explore Properties</button>
          </div>
        ) : (
          <div className="properties-grid">
            {wishlistProperties.map(p => (
              <PropertyCard
                key={p.id}
                property={p}
                isWishlisted={wishlisted.has(p.id)}
                onWishlist={toggle}
              />
            ))}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
