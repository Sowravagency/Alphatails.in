import "../styles/layout.css";
import FestivalDecor, { FestivalGreetingBar } from "../festivals/FestivalDecor.jsx";
import AlphaTailsLogo from "./AlphaTailsLogo.jsx";
import { useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import {
  PawPrint, ShoppingBag, Menu, X, Search, User,
  ArrowRight, Droplets, Scissors, Sparkles, Home,
  Info, PhoneCall, Calendar, Phone
} from 'lucide-react';

const DRAWER_ITEMS = [
  { title: 'Home', desc: 'AlphaTails studio & highlights', icon: Home, to: '/' },
  { title: 'Services', desc: 'All live grooming categories & booking', icon: Scissors, to: '/appointment' },
  { title: 'Consultation', desc: 'Doctor appointment with Dr. Arjun Nair', icon: Calendar, to: '/consultation' },
  { title: 'Shop', desc: 'Food, shampoos, toys & accessories', icon: ShoppingBag, to: '/shop' },
  { title: 'About us', desc: 'Sanitized studio & gentle care story', icon: Info, to: '/about' },
  { title: 'Contact', desc: 'Hours, location & quick inquiry', icon: PhoneCall, to: '/contact' },
  { title: 'My Account', desc: 'Sign in, orders & booked slots', icon: User, to: '/account' },
];

export default function Layout({ children, cartCount, onOpenCart, settings, offers = [], coupons = [], user }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();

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

  const rawPhone = settings?.phone && settings.phone !== '+91 98765 43210' ? settings.phone : '+91 73960 54974';
  const phoneHref = `tel:${rawPhone.replace(/\s+/g, '')}`;
  const supportEmail = settings?.email && settings.email !== 'hello@alphatails.in' ? settings.email : 'alphatails.support@gmail.com';
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(supportEmail)}`;
  const instaHref = 'https://www.instagram.com/sowravagency?knvt=MWdodzhpMmlheWNsaA==';
  const todayStr = new Date().toISOString().slice(0, 10);
  const activeOffers = (Array.isArray(offers) ? offers : []).filter(
    (o) => o && o.active !== false && (!o.validUntil || o.validUntil >= todayStr)
  );
  const activeCoupons = (Array.isArray(coupons) ? coupons : []).filter(
    (c) => c && c.active !== false && (!c.expiryDate || c.expiryDate >= todayStr)
  );
  const tickerItems = [
    ...activeOffers.map((offer) => ({
      id: `offer-${offer.id}`,
      to: offer.targetLink || '/shop',
      badge: offer.badge || 'Offer',
      title: offer.title,
      discount: offer.discountText || '',
      code: offer.couponCode || '',
    })),
    ...activeCoupons.map((c) => {
      const scopeLabel = c.appliesTo === 'services' ? 'Services' : c.appliesTo === 'shop' ? 'Shop' : 'Shop & Services';
      const discountLabel = c.discountType === 'flat' ? `Flat ₹${c.discountValue}/- OFF` : `${c.discountValue}% OFF`;
      return {
        id: `cpn-${c.id}`,
        to: c.appliesTo === 'services' ? '/appointment' : '/shop',
        badge: `${scopeLabel} Coupon`,
        title: discountLabel,
        discount: c.minOrderAmount > 0 ? `Min ₹${c.minOrderAmount}/-` : '',
        code: c.code,
      };
    }),
  ];

  return (
    <div className="app-shell">
      <FestivalDecor />
      <FestivalGreetingBar />
      {/* Scrolling Special Offers & Coupons Bar (above header) */}
      {tickerItems.length > 0 && (
        <div className="offer-ticker-bar" aria-label="Active Offers and Coupons">
          <div className="offer-ticker-track">
            {[...tickerItems, ...tickerItems].map((item, idx) => (
              <Link
                key={`${item.id}-${idx}`}
                to={item.to}
                className="offer-ticker-item"
              >
                <span className="offer-ticker-badge">{item.badge}</span>
                <strong>{item.title}</strong>
                {item.discount && <span>• {item.discount}</span>}
                {item.code && (
                  <span className="offer-ticker-code">Use code: {item.code}</span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
      {/* Patterned Teal Header (Desktop, Tablet & Mobile) */}
      <header className="site-header-vetic">
        <div className="container header-vetic-inner">
          {/* Top-Left Hamburger (Mobile / Small Tablet) */}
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
              <AlphaTailsLogo size="100%" color="#000000" />
            </span>
            <span>{settings?.storeName || 'AlphaTails'}</span>
          </Link>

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
            <NavLink to="/consultation" className="vetic-nav-link">Consultation</NavLink>
            <NavLink to="/shop" className="vetic-nav-link">Shop</NavLink>
            <NavLink to="/about" className="vetic-nav-link">About us</NavLink>
            <NavLink to="/contact" className="vetic-nav-link">Contact</NavLink>
          </nav>

          {/* Action Icons (Cart + Public Customer Account — NO Admin link!) */}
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
              to="/account"
              className="icon-btn account-icon-btn"
              title={user ? `Account (${user.name})` : 'Log In / Sign Up'}
              aria-label={user ? 'My Account' : 'Log In / Sign Up'}
            >
              <User size={20} strokeWidth={2} />
              {user && <span className="user-online-dot" />}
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

      {/* Mobile Left Slide-Over Drawer */}
      {drawerOpen && (
        <div className="mobile-drawer-backdrop" onClick={closeDrawer}>
          <aside className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <Link to="/" className="vetic-logo" onClick={closeDrawer} style={{ color: '#00796B' }}>
                <span className="vetic-logo-mark" style={{ background: '#E0F7FA' }}>
                  <AlphaTailsLogo size="100%" color="#000000" />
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

      {/* Public Footer — NO Admin link anywhere! */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <span style={{ width: 34, height: 34, padding: 3, borderRadius: 8, background: '#fff', display: 'grid', placeItems: 'center' }}>
                  <AlphaTailsLogo size="100%" color="#000000"/>
                </span>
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
                <Link to="/appointment">Services & Grooming</Link>
                <Link to="/consultation">Doctor Appointment</Link>
                <Link to="/about">About Us</Link>
                <Link to="/contact">Contact Studio</Link>
                <Link to="/account">My Account</Link>
                <Link to="/privacy">Privacy Policy (DPDP)</Link>
              </div>
            </div>
            <div>
              <h4>Visit & Support</h4>
              <div style={{ display: 'grid', gap: 6, fontSize: '0.9rem' }}>
                <a href={phoneHref}>{rawPhone}</a>
                <a href={gmailHref} target="_blank" rel="noopener noreferrer">{supportEmail}</a>
                <span>{settings?.address || 'AlphaTails Pet Studio'}</span>
              </div>
            </div>
          </div>

          <div className="footer-bottom">
            <a href={instaHref} target="_blank" rel="noopener noreferrer" style={{ color: '#E0F7FA' }}>
              © {new Date().getFullYear()} Sow-Ra-V digital solution. All rights reserved.
            </a>
            <span>Gentle Grooming & Pet Essentials</span>
          </div>
        </div>
      </footer>

      {/* Mobile Floating Call Button (Contact page only) */}
      {pathname === '/contact' && (
        <a href={phoneHref} className="mobile-fab-call" aria-label="Call AlphaTails studio">
          <Phone size={22} />
        </a>
      )}

      {/* Mobile Bottom Navigation Bar (matches desktop header options — NO Admin tab!) */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className="bottom-nav-item">
          <Home size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/appointment" className="bottom-nav-item">
          <Scissors size={20} />
          <span>Services</span>
        </NavLink>
        <NavLink to="/consultation" className="bottom-nav-item">
          <Calendar size={20} />
          <span>Consult</span>
        </NavLink>
        <NavLink to="/shop" className="bottom-nav-item">
          <ShoppingBag size={20} />
          <span>Shop</span>
        </NavLink>
        <NavLink to="/contact" className="bottom-nav-item">
          <PhoneCall size={20} />
          <span>Contact</span>
        </NavLink>
      </nav>
    </div>
  );
}
