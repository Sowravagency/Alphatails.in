import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  PawPrint, ShoppingBag, Menu, X, MapPin, Search, User,
  ChevronDown, ShieldCheck, ArrowRight, Droplets, Scissors,
  Sparkles, Home, Info, PhoneCall, Calendar, Phone
} from 'lucide-react';

const LOCATIONS = ['Near You', 'Bengaluru', 'Studio Visit', 'Store Pickup'];

const DRAWER_ITEMS = [
  { title: 'Home', desc: 'AlphaTails studio & quick booking', icon: Home, to: '/' },
  { title: 'Bathing', desc: 'Bathing & Drying and medicated baths', icon: Droplets, to: '/appointment?category=bathing' },
  { title: 'Nails & Sanitary', desc: 'Nail trim, ear care & sanitary cuts', icon: Scissors, to: '/appointment?category=nails-sanitary' },
  { title: 'Full Grooming', desc: 'Breed cuts, Teddy Bear & sedation care', icon: Sparkles, to: '/appointment?category=grooming' },
  { title: 'Shop Essentials', desc: 'Food, shampoos, toys & accessories', icon: ShoppingBag, to: '/shop' },
  { title: 'About AlphaTails', desc: 'Sanitized studio & gentle care story', icon: Info, to: '/about' },
  { title: 'Contact Studio', desc: 'Hours, location & quick inquiry', icon: PhoneCall, to: '/contact' },
];

export default function Layout({ children, cartCount, onOpenCart, settings }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [location, setLocation] = useState('Near You');
  const [locOpen, setLocOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const closeDrawer = () => setDrawerOpen(false);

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
    setDrawerOpen(false);
  }

  const phoneHref = `tel:${(settings?.phone || '+919876543210').replace(/\s+/g, '')}`;

  return (
    <div className="app-shell">
      {/* Header (White crisp bar on Desktop/Tablet, Teal stacked bar with top-left hamburger on Mobile) */}
      <header className="site-header-vetic">
        <div className="container header-vetic-inner">
          {/* Top-Left Hamburger (shown on mobile/small tablet) */}
          <button
            type="button"
            className="vetic-mobile-toggle"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={22} />
          </button>

          {/* Brand Logo */}
          <Link to="/" className="vetic-logo" onClick={closeDrawer}>
            <span className="vetic-logo-mark">
              <PawPrint size={19} strokeWidth={2.4} />
            </span>
            <span>{settings?.storeName || 'AlphaTails'}</span>
          </Link>

          {/* Location Selector */}
          <div className="loc-wrap">
            <button
              type="button"
              className="loc-pill"
              onClick={() => setLocOpen((v) => !v)}
              aria-label="Select location"
            >
              <MapPin size={14} className="loc-pin-icon" />
              <span>{location}</span>
              <ChevronDown size={13} className="loc-chevron-icon" />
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

          {/* Desktop/Tablet Search Bar */}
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

          {/* Desktop Navigation Links */}
          <nav className="vetic-nav">
            <NavLink to="/appointment" className="vetic-nav-link">Services</NavLink>
            <NavLink to="/shop" className="vetic-nav-link">Shop</NavLink>
            <NavLink to="/about" className="vetic-nav-link">About us</NavLink>
            <NavLink to="/contact" className="vetic-nav-link">Contact</NavLink>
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
            >
              <User size={20} strokeWidth={2} />
            </Link>
          </div>
        </div>

        {/* Mobile Second Row: Full-Width Pill Search */}
        <div className="mobile-search-bar">
          <form className="mobile-search-form" onSubmit={handleSearch}>
            <Search size={17} color="#00796B" className="header-search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bathing, grooming or pet food..."
              aria-label="Search bathing, grooming or pet food"
            />
          </form>
        </div>
      </header>

      {/* Mobile Left Slide-Over Drawer (Unique AlphaTails Style) */}
      {drawerOpen && (
        <div className="mobile-drawer-backdrop" onClick={closeDrawer}>
          <aside className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <Link to="/" className="vetic-logo" onClick={closeDrawer} style={{ color: '#00796B' }}>
                <span className="vetic-logo-mark" style={{ background: '#00796B', color: '#fff' }}>
                  <PawPrint size={18} strokeWidth={2.4} />
                </span>
                <span>{settings?.storeName || 'AlphaTails'}</span>
              </Link>
              <button
                type="button"
                className="drawer-close-btn"
                onClick={closeDrawer}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mobile-drawer-list">
              {DRAWER_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.title} to={item.to} className="drawer-nav-card" onClick={closeDrawer}>
                    <span className="drawer-card-icon">
                      <Icon size={18} />
                    </span>
                    <span className="drawer-card-text">
                      <strong>{item.title}</strong>
                      <small>{item.desc}</small>
                    </span>
                    <ArrowRight size={16} className="drawer-card-arrow" />
                  </Link>
                );
              })}
            </div>

            <div className="mobile-drawer-footer">
              <span className="drawer-footer-note">Ready for a fresh coat?</span>
              <strong>Reserve an open grooming slot in seconds.</strong>
              <Link to="/appointment" className="btn btn-primary" style={{ width: '100%', marginTop: 10 }} onClick={closeDrawer}>
                <Calendar size={17} /> Book a Grooming Slot
              </Link>
            </div>
          </aside>
        </div>
      )}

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

      {/* Mobile Floating Call Button */}
      <a href={phoneHref} className="mobile-fab-call" aria-label="Call AlphaTails studio">
        <Phone size={22} />
      </a>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className="bottom-nav-item">
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/appointment?category=bathing" className="bottom-nav-item">
          <Droplets size={20} />
          <span>Bathing</span>
        </NavLink>
        <NavLink to="/appointment" className="bottom-nav-item">
          <Calendar size={20} />
          <span>Book</span>
        </NavLink>
        <NavLink to="/shop" className="bottom-nav-item">
          <ShoppingBag size={20} />
          <span>Shop</span>
        </NavLink>
        <NavLink to="/admin" className="bottom-nav-item">
          <User size={20} />
          <span>Admin</span>
        </NavLink>
      </nav>
    </div>
  );
}
