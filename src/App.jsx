import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { fetchStorefront, authMe, authLogout } from './api.js';
import Layout from './components/Layout.jsx';
import CartDrawer from './components/CartDrawer.jsx';
import AuthModal from './components/AuthModal.jsx';
import HomePage from './pages/home/HomePage.jsx';
import ShopPage from './pages/shop/ShopPage.jsx';
import AppointmentPage from './pages/appointment/AppointmentPage.jsx';
import AboutPage from './pages/about/AboutPage.jsx';
import ContactPage from './pages/contact/ContactPage.jsx';
import ConsultationPage from './pages/consultation/ConsultationPage.jsx';
import AccountPage from './pages/account/AccountPage.jsx';
import AdminPage from './pages/admin/AdminPage.jsx';
import PrivacyPage from './pages/privacy/PrivacyPage.jsx';
import SeoHead from './components/SeoHead.jsx';

// 2-hour inactivity auto-logout (applies to BOTH Customer Profile & Admin Dashboard)
const INACTIVITY_TIMEOUT_MS = 2 * 60 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'at_last_activity';
const STOREFRONT_CACHE_KEY = 'at_storefront_cache';
const USER_CACHE_KEY = 'at_user_cache';

function readCachedJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function isSessionExpired() {
  const last = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
  if (!last) return false;
  return Date.now() - last > INACTIVITY_TIMEOUT_MS;
}

function recordActivity() {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(Date.now()));
  } catch {
    // ignore storage quota errors
  }
}

export default function App() {
  const { pathname, search } = useLocation();
  // Hydrate storefront immediately from cache to avoid blank/loading delay on refresh
  const [data, setData] = useState(() => readCachedJson(STOREFRONT_CACHE_KEY));

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, search]);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('at_cart');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  // Mobile Back button closes the Cart Drawer instead of navigating away behind it
  useEffect(() => {
    if (!cartOpen) return undefined;
    window.history.pushState({ cartDrawerOpen: true }, '');
    const handlePopState = () => {
      setCartOpen(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [cartOpen]);

  const handleCloseCart = useCallback(() => {
    if (window.history.state?.cartDrawerOpen) {
      window.history.back();
    } else {
      setCartOpen(false);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('at_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const [authToken, setAuthToken] = useState(() => {
    if (isSessionExpired()) {
      localStorage.removeItem('at_user_token');
      localStorage.removeItem(USER_CACHE_KEY);
      sessionStorage.removeItem('at_admin_pin');
      return '';
    }
    return localStorage.getItem('at_user_token') || '';
  });
  const [adminPin, setAdminPin] = useState(() => {
    if (isSessionExpired()) {
      sessionStorage.removeItem('at_admin_pin');
      return '';
    }
    return sessionStorage.getItem('at_admin_pin') || '';
  });
  const [currentUser, setCurrentUser] = useState(() => {
    if (isSessionExpired() || !localStorage.getItem('at_user_token')) {
      return null;
    }
    return readCachedJson(USER_CACHE_KEY);
  });
  const [authLoading, setAuthLoading] = useState(() => {
    const hasToken = !isSessionExpired() && Boolean(localStorage.getItem('at_user_token'));
    return hasToken && !readCachedJson(USER_CACHE_KEY);
  });
  const [authModal, setAuthModal] = useState({ open: false, title: '', subtitle: '' });
  const [sessionNotice, setSessionNotice] = useState('');

  const loadStorefront = useCallback(async () => {
    try {
      const res = await fetchStorefront();
      setData(res);
      writeCachedJson(STOREFRONT_CACHE_KEY, res);
    } catch (err) {
      console.error('Failed to load storefront:', err);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  const handleLogout = useCallback(async () => {
    if (authToken) {
      await authLogout(authToken).catch(() => {});
    }
    localStorage.removeItem('at_user_token');
    localStorage.removeItem(USER_CACHE_KEY);
    setAuthToken('');
    setCurrentUser(null);
    setAuthLoading(false);
  }, [authToken]);

  const handleAdminLogout = useCallback(() => {
    sessionStorage.removeItem('at_admin_pin');
    setAdminPin('');
  }, []);

  // Auto-logout after 2 hours of inactivity for BOTH Customer Profile & Admin Dashboard
  useEffect(() => {
    if (!authToken && !adminPin) return undefined;

    recordActivity();
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    let lastWrite = Date.now();
    const onActivity = () => {
      const now = Date.now();
      // Throttle localStorage writes to once every 10 seconds
      if (now - lastWrite > 10000) {
        lastWrite = now;
        recordActivity();
      }
    };
    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));

    const timer = setInterval(() => {
      if (isSessionExpired()) {
        handleLogout();
        handleAdminLogout();
        localStorage.removeItem(LAST_ACTIVITY_KEY);
        setSessionNotice('You were logged out automatically after 2 hours of inactivity for security.');
      }
    }, 30000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      clearInterval(timer);
    };
  }, [authToken, adminPin, handleLogout, handleAdminLogout]);

  useEffect(() => {
    if (!authToken) {
      localStorage.removeItem(USER_CACHE_KEY);
      setCurrentUser(null);
      setAuthLoading(false);
      return;
    }
    let active = true;
    authMe(authToken)
      .then((res) => {
        if (!active) return;
        setCurrentUser(res.user);
        writeCachedJson(USER_CACHE_KEY, res.user);
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem('at_user_token');
        localStorage.removeItem(USER_CACHE_KEY);
        setAuthToken('');
        setCurrentUser(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authToken]);

  function handleAuthSuccess(token, user) {
    recordActivity();
    setSessionNotice('');
    localStorage.setItem('at_user_token', token);
    writeCachedJson(USER_CACHE_KEY, user);
    setAuthToken(token);
    setCurrentUser(user);
    setAuthLoading(false);
  }

  function handleAdminLogin(verifiedPin) {
    recordActivity();
    setSessionNotice('');
    sessionStorage.setItem('at_admin_pin', verifiedPin);
    setAdminPin(verifiedPin);
  }

  function handleAddToCart(product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...product, qty: 1 }];
    });
    setCartOpen(true);
  }

  function handleUpdateQty(productId, qty) {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== productId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.id === productId ? { ...i, qty } : i)));
  }

  function handleRemoveFromCart(productId) {
    setCart((prev) => prev.filter((i) => i.id !== productId));
  }

  function handleClearCart() {
    setCart([]);
  }

  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0);

  // When Admin is authenticated inside /account, render Admin Dashboard COMPLETELY standalone
  // (zero public header, search bar, cart, footer, or links to customer pages!)
  if (adminPin && pathname === '/account') {
    return (
      <AdminPage
        onStorefrontRefresh={loadStorefront}
        onAdminLogout={handleAdminLogout}
      />
    );
  }

  return (
    <>
      <SeoHead />
      <Routes>
        {/* Direct /admin URLs are completely disabled for safety — redirect to Home */}
        <Route path="/admin" element={<Navigate to="/" replace />} />
        <Route path="/admin/*" element={<Navigate to="/" replace />} />

        <Route
          path="*"
          element={
            <Layout
              cartCount={cartCount}
              onOpenCart={() => setCartOpen(true)}
              settings={data?.settings}
              offers={data?.offers}
              coupons={data?.coupons}
              user={currentUser}
            >
              {sessionNotice && (
                <div className="container" style={{ paddingTop: 12 }}>
                  <div className="alert alert-info" style={{ marginBottom: 0 }}>
                    {sessionNotice}
                  </div>
                </div>
              )}
              <Routes>
                <Route path="/" element={<HomePage data={data} onAddToCart={handleAddToCart} />} />
                <Route path="/shop" element={<ShopPage products={data?.products} offers={data?.offers} shopCategories={data?.settings?.shopCategories} onAddToCart={handleAddToCart} />} />
                <Route
                  path="/appointment"
                  element={
                    <AppointmentPage
                      data={data}
                      user={currentUser}
                      authToken={authToken}
                      onBookingSuccess={loadStorefront}
                      onRequireAuth={(opts) => setAuthModal({ open: true, ...opts })}
                    />
                  }
                />
                <Route path="/about" element={<AboutPage />} />
                <Route path="/contact" element={<ContactPage settings={data?.settings} />} />
                <Route path="/privacy" element={<PrivacyPage settings={data?.settings} />} />
                <Route
                  path="/consultation"
                  element={
                    <ConsultationPage
                      data={data}
                      user={currentUser}
                      authToken={authToken}
                      onBookingSuccess={loadStorefront}
                      onRequireAuth={(opts) => setAuthModal({ open: true, ...opts })}
                    />
                  }
                />
                {/* Admin Dashboard opens ONLY via authenticated Profile login (no /admin URL!) */}
                <Route
                  path="/account"
                  element={
                    adminPin ? (
                      <AdminPage
                        onStorefrontRefresh={loadStorefront}
                        onAdminLogout={handleAdminLogout}
                      />
                    ) : (
                      <AccountPage
                        user={currentUser}
                        token={authToken}
                        authLoading={authLoading}
                        onAuthSuccess={handleAuthSuccess}
                        onAdminLogin={handleAdminLogin}
                        onLogout={handleLogout}
                      />
                    )
                  }
                />
              </Routes>
            </Layout>
          }
        />
      </Routes>

      <CartDrawer
        open={cartOpen}
        onClose={handleCloseCart}
        cart={cart}
        user={currentUser}
        authToken={authToken}
        codMaxDistanceKm={data?.settings?.codMaxDistanceKm ?? 30}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveFromCart}
        onClear={handleClearCart}
        onOrderSuccess={loadStorefront}
        onRequireAuth={(opts) => setAuthModal({ open: true, ...opts })}
      />

      <AuthModal
        open={authModal.open}
        title={authModal.title}
        subtitle={authModal.subtitle}
        onClose={() => setAuthModal({ open: false, title: '', subtitle: '' })}
        onAuthSuccess={handleAuthSuccess}
        onAdminLogin={handleAdminLogin}
      />
    </>
  );
}
