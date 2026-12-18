import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { PawPrint, ShoppingBag, Menu, X, ShieldCheck } from 'lucide-react';

export default function Layout({ children, cartCount, onOpenCart, settings }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="logo-link" onClick={closeMenu}>
            <span className="logo-badge">
              <PawPrint size={22} />
            </span>
            <span>{settings?.storeName || 'AlphaTails'}</span>
          </Link>

          <nav className={`nav-links ${menuOpen ? 'open' : ''}`}>
            <NavLink to="/" end className="nav-link" onClick={closeMenu}>Home</NavLink>
            <NavLink to="/shop" className="nav-link" onClick={closeMenu}>Shop</NavLink>
            <NavLink to="/appointment" className="nav-link" onClick={closeMenu}>Appointment</NavLink>
            <NavLink to="/about" className="nav-link" onClick={closeMenu}>About</NavLink>
            <NavLink to="/contact" className="nav-link" onClick={closeMenu}>Contact</NavLink>
          </nav>

          <div className="header-actions">
            <button type="button" className="cart-btn" onClick={onOpenCart}>
              <ShoppingBag size={18} />
              <span>Cart</span>
              <span className="cart-count">{cartCount}</span>
            </button>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X size={22} /> : <Menu size={22} />}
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
