import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  PawPrint, ShoppingBag, Menu, X, MapPin, Search, User, ChevronDown, ShieldCheck
} from 'lucide-react';

const LOCATIONS = ['Near You', 'Bengaluru', 'Studio Visit', 'Store Pickup'];

export default function Layout({ children, cartCount, onOpenCart, settings }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location, setLocation] = useState('Near You');
  const [locOpen, setLocOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const closeMenu = () => setMenuOpen(false);

  function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    const isService = ['bath', 'groom', 'nail', 'ear', 'sanitary', 'puppy', 'teddy', 'summer', 'anesthesia', 'cut']
      .some((kw) => lower.includes(kw));
    if (isService) {
      let cat = 'grooming';
      if (lower.includes('bath')) cat = 'bathing';
      else if (lower.includes('nail') || lower.includes('ear') || lower.includes('sanitary')) cat = 'nails-sanitary';
      navigate(`/appointment?category=${cat}`);
    } else {
      navigate(`/shop?q=${encodeURIComponent(q)}`);
    }
    setMenuOpen(false);
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header-vetic">
        <div className="container header-vetic-inner">
          {/* Brand Logo */}
          <Link to="/" className="vetic-logo" onClick={closeMenu}>
            <span className="vetic-logo-mark">
              <PawPrint size={20} strokeWidth={2.4} />
            </span>
            <span>{settings?.storeName || 'alphatails'}</span>
          </Link>

          {/* Location Selector (Desktop & Tablet) */}
          <div className="loc-wrap">
            <button
              type="button"
              className="loc-pill"
              onClick={() => setLocOpen((v) => !v)}
              aria-label="Select location"
            >
              <MapPin size={15} color="#00796B" />
              <span>{location}</span>
              <ChevronDown size={14} color="#466575" />
            </button>
            {locOpen && (
              <div className="loc-dropdown" onMouseLeave={() => setLocOpen(false)}>
                {LOCATIONS.map((loc) => (
                  <button
                    key={loc}
                    type="button"
                    className={`loc-option ${location === loc ? 'active' : ''}`}
                    onClick={() => {
                      setLocation(loc);
                      setLocOpen(false);
                    }}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search Bar */}
          <form className="header-search" onSubmit={handleSearch}>
            <Search size={16} color="#00796B" className="header-search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for Services and Food"
              aria-label="Search for Services and Food"
            />
          </form>

          {/* Navigation Links */}
          <nav className={`vetic-nav ${menuOpen ? 'open' : ''}`}>
            <NavLink to="/appointment" className="vetic-nav-link" onClick={closeMenu}>Services</NavLink>
            <NavLink to="/shop" className="vetic-nav-link" onClick={closeMenu}>Shop</NavLink>
            <NavLink to="/about" className="vetic-nav-link" onClick={closeMenu}>About us</NavLink>
            <NavLink to="/contact" className="vetic-nav-link" onClick={closeMenu}>Contact</NavLink>
          </nav>

          {/* Action Icons */}
          <div className="vetic-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenCart}
              aria-label="Open shopping cart"
            >
              <ShoppingBag size={20} strokeWidth={2} />
              {cartCount > 0 && <span className="icon-badge">{cartCount}</span>}
            </button>
            <Link
              to="/admin"
              className="icon-btn"
              title="Admin Panel"
              aria-label="Admin Panel"
              onClick={closeMenu}
            >
              <User size={20} strokeWidth={2} />
            </Link>
            <button
              type="button"
              className="vetic-mobile-toggle"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>
      </header>

      <main style={{ flex: 1 }}>{children}</main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <PawPrint size={22} color="#E0F7FA" />
                <strong style={{ fontSize: '1.2rem', color: '#fff' }}>
                  {settings?.storeName || 'AlphaTails'}
                </strong>
              </div>
              <p style={{ fontSize: '0.92rem', maxWidth: 340 }}>
                {settings?.tagline || 'Pet Care, Grooming & Essentials'} — gentle grooming,
                medicated baths, and curated pet nutrition under one roof.
              </p>
            </div>
            <div>
              <h4>Quick Links</h4>
              <div style={{ display: 'grid', gap: 8, fontSize: '0.92rem' }}>
                <Link to="/shop">Shop Essentials</Link>
                <Link to="/appointment">Book Grooming</Link>
                <Link to="/about">About Us</Link>
                <Link to="/contact">Contact Studio</Link>
              </div>
            </div>
            <div>
              <h4>Visit & Support</h4>
              <div style={{ display: 'grid', gap: 6, fontSize: '0.9rem' }}>
                <span>{settings?.phone || '+91 98765 43210'}</span>
                <span>{settings?.email || 'hello@alphatails.in'}</span>
                <span>{settings?.address || 'AlphaTails Pet Studio'}</span>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} AlphaTails.in. All rights reserved.</span>
            <Link
              to="/admin"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#E0F7FA' }}
            >
              <ShieldCheck size={16} />
              Admin Panel
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
