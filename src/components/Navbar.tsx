import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, User, LogOut, LayoutDashboard, ShieldCheck, ChevronDown, Heart, PlusCircle, Award } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import AuthModal from './AuthModal';

export default function Navbar() {
  const { user, profile, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [authModal, setAuthModal] = useState<{ mode: 'signin' | 'signup'; role?: 'host' | 'guest' } | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
    setDropdownOpen(false);
  };

  const handleListProperty = () => {
    if (!user) {
      setAuthModal({ mode: 'signup', role: 'host' });
    } else if (profile?.role === 'guest') {
      setAuthModal({ mode: 'signup', role: 'host' });
    } else {
      navigate('/host');
    }
    setMenuOpen(false);
  };

  return (
    <>
      <nav className="navbar">
        <div className="nav-container">
          <Link to="/" className="nav-logo">
            <div className="logo-icon-circle">N</div>
            <span className="logo-text">RoamNaija <span className="logo-sub">Stays</span></span>
          </Link>

          <div className="nav-links desktop-only">
            <Link to="/search" className="nav-link">Stays</Link>
            <a href="/#deals" className="nav-link">Deals</a>
            <a href="/#attractions" className="nav-link">Attractions</a>
            <a href="/#taxis" className="nav-link">Airport Taxis</a>
            <a href="/#contact" className="nav-link">Contact</a>
          </div>

          <div className="nav-actions desktop-only">
            {/* Always-visible List Your Property CTA */}
            <button className="list-property-nav-btn" onClick={handleListProperty}>
              <PlusCircle size={15} />
              List Your Property
            </button>

            {!user && (
              <>
                <button className="nav-link" onClick={() => setAuthModal({ mode: 'signin' })}>Sign In</button>
                <button className="btn-primary btn-sm" onClick={() => setAuthModal({ mode: 'signup' })}>Join Free</button>
              </>
            )}

            {user && profile && (
              <div className="user-dropdown" onClick={() => setDropdownOpen(!dropdownOpen)}>
                <div className="user-avatar">
                  {profile.full_name?.[0]?.toUpperCase() || 'U'}
                </div>
                <span className="user-name">{profile.full_name?.split(' ')[0]}</span>
                {profile.roam_points > 0 && (
                  <span className="nav-points-badge">🏆 {profile.roam_points}</span>
                )}
                <ChevronDown size={14} />
                {dropdownOpen && (
                  <div className="dropdown-menu" onClick={e => e.stopPropagation()}>
                    <div className="dropdown-header">
                      <strong>{profile.full_name}</strong>
                      <span className={`role-badge role-${profile.role}`}>{profile.role}</span>
                    </div>
                    {profile.roam_points > 0 && (
                      <div className="dropdown-points">
                        <Award size={14} /> {profile.roam_points} RoamPoints
                      </div>
                    )}
                    {profile.role === 'host' && (
                      <Link to="/host" className="dropdown-item" onClick={() => setDropdownOpen(false)}>
                        <LayoutDashboard size={15} /> Host Dashboard
                      </Link>
                    )}
                    {profile.role === 'admin' && (
                      <Link to="/admin" className="dropdown-item" onClick={() => setDropdownOpen(false)}>
                        <ShieldCheck size={15} /> Admin Panel
                      </Link>
                    )}
                    <Link to="/bookings" className="dropdown-item" onClick={() => setDropdownOpen(false)}>
                      <User size={15} /> My Bookings
                    </Link>
                    <Link to="/wishlist" className="dropdown-item" onClick={() => setDropdownOpen(false)}>
                      <Heart size={15} /> Saved Stays
                    </Link>
                    <button className="dropdown-item danger" onClick={handleSignOut}>
                      <LogOut size={15} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button className="mobile-menu-btn mobile-only" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {menuOpen && (
          <div className="mobile-menu">
            {/* List Your Property — top of mobile menu */}
            <button className="mobile-list-property-btn" onClick={handleListProperty}>
              <PlusCircle size={16} /> List Your Property
            </button>
            <Link to="/search" className="mobile-link" onClick={() => setMenuOpen(false)}>Stays</Link>
            <a href="/#deals" className="mobile-link" onClick={() => setMenuOpen(false)}>Deals</a>
            <a href="/#attractions" className="mobile-link" onClick={() => setMenuOpen(false)}>Attractions</a>
            <a href="/#taxis" className="mobile-link" onClick={() => setMenuOpen(false)}>Airport Taxis</a>
            <a href="/#contact" className="mobile-link" onClick={() => setMenuOpen(false)}>Contact</a>
            {!user ? (
              <>
                <button className="mobile-link" onClick={() => { setAuthModal({ mode: 'signin' }); setMenuOpen(false); }}>Sign In</button>
                <button className="mobile-link accent" onClick={() => { setAuthModal({ mode: 'signup' }); setMenuOpen(false); }}>Join Free</button>
              </>
            ) : (
              <>
                <div className="mobile-user-info">
                  <span>{profile?.full_name}</span>
                  <span className={`role-badge role-${profile?.role}`}>{profile?.role}</span>
                </div>
                {profile?.role === 'host' && (
                  <Link to="/host" className="mobile-link" onClick={() => setMenuOpen(false)}>Host Dashboard</Link>
                )}
                {profile?.role === 'admin' && (
                  <Link to="/admin" className="mobile-link" onClick={() => setMenuOpen(false)}>Admin Panel</Link>
                )}
                <Link to="/bookings" className="mobile-link" onClick={() => setMenuOpen(false)}>My Bookings</Link>
                <Link to="/wishlist" className="mobile-link" onClick={() => setMenuOpen(false)}>Saved Stays</Link>
                <button className="mobile-link danger" onClick={() => { handleSignOut(); setMenuOpen(false); }}>Sign Out</button>
              </>
            )}
          </div>
        )}
      </nav>

      {authModal && (
        <AuthModal
          onClose={() => setAuthModal(null)}
          defaultMode={authModal.mode}
          defaultRole={authModal.role}
        />
      )}
    </>
  );
}
