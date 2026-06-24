import { Link } from 'react-router-dom';
import { Phone, Mail, MapPin, Instagram, Twitter, Facebook } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="footer-top">
        <div className="footer-container">
          {/* Brand */}
          <div className="footer-brand">
            <div className="footer-logo">
              <div className="logo-icon-circle sm">N</div>
              <div>
                <span className="footer-logo-name">RoamNaija <span>Stays</span></span>
              </div>
            </div>
            <p>Nigeria's leading booking platform. We connect travelers with authentic Nigerian hospitality, ensuring every stay is memorable and secure.</p>
            <div className="footer-socials">
              <a href="#" aria-label="Instagram"><Instagram size={18} /></a>
              <a href="#" aria-label="Twitter"><Twitter size={18} /></a>
              <a href="#" aria-label="Facebook"><Facebook size={18} /></a>
            </div>
          </div>

          {/* Explore */}
          <div className="footer-col">
            <h4>Explore</h4>
            <Link to="/search?city=Lagos">Lagos Stays</Link>
            <Link to="/search?city=Abuja">Abuja Apartments</Link>
            <a href="#attractions">Tourist Attractions</a>
            <a href="#taxis">Airport Pickups</a>
          </div>

          {/* Host */}
          <div className="footer-col">
            <h4>Host</h4>
            <Link to="/host">List your Property</Link>
            <a href="#">Host Guidelines</a>
            <a href="#">Safety for Hosts</a>
            <a href="#">Community Forum</a>
          </div>

          {/* Support */}
          <div className="footer-col">
            <h4>Support</h4>
            <a href="#">Help Center</a>
            <a href="#">Safety Information</a>
            <a href="#">Cancellation Options</a>
            <a href="#contact">Contact Us</a>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="footer-bottom-inner">
          <p>© 2024 RoamNaija Stays. All rights reserved.</p>
          <div className="footer-legal">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
