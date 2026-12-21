import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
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

export default function App() {
  const { pathname, search } = useLocation();
  const [data, setData] = useState(null);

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

  useEffect(() => {
    try {
      localStorage.setItem('at_cart', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem('at_user_token') || '');
  const [currentUser, setCurrentUser] = useState(null);
  const [authModal, setAuthModal] = useState({ open: false, title: '', subtitle: '' });

  const loadStorefront = useCallback(async () => {
    try {
      const res = await fetchStorefront();
      setData(res);
    } catch (err) {
      console.error('Failed to load storefront:', err);
    }
  }, []);

  useEffect(() => {
    loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    if (!authToken) {
      setCurrentUser(null);
      return;
    }
    authMe(authToken)
      .then((res) => setCurrentUser(res.user))
      .catch(() => {
        localStorage.removeItem('at_user_token');
        setAuthToken('');
        setCurrentUser(null);
      });
  }, [authToken]);

  function handleAuthSuccess(token, user) {
    localStorage.setItem('at_user_token', token);
    setAuthToken(token);
    setCurrentUser(user);
  }

  async function handleLogout() {
    if (authToken) {
      await authLogout(authToken).catch(() => {});
    }
    localStorage.removeItem('at_user_token');
    setAuthToken('');
    setCurrentUser(null);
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

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <>
      <Routes>
        <Route
          path="/admin/*"
          element={<AdminPage onStorefrontRefresh={loadStorefront} />}
        />
        <Route
          path="*"
          element={
            <Layout
              cartCount={cartCount}
              onOpenCart={() => setCartOpen(true)}
              settings={data?.settings}
              user={currentUser}
            >
              <Routes>
                <Route path="/" element={<HomePage data={data} onAddToCart={handleAddToCart} />} />
                <Route path="/shop" element={<ShopPage products={data?.products} offers={data?.offers} onAddToCart={handleAddToCart} />} />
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
                <Route
                  path="/account"
                  element={
                    <AccountPage
                      user={currentUser}
                      token={authToken}
                      onAuthSuccess={handleAuthSuccess}
                      onLogout={handleLogout}
                    />
                  }
                />
              </Routes>
            </Layout>
          }
        />
      </Routes>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        user={currentUser}
        authToken={authToken}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveFromCart}
        onClear={() => setCart([])}
        onOrderSuccess={loadStorefront}
        onRequireAuth={(opts) => setAuthModal({ open: true, ...opts })}
      />

      <AuthModal
        open={authModal.open}
        title={authModal.title}
        subtitle={authModal.subtitle}
        onClose={() => setAuthModal({ open: false, title: '', subtitle: '' })}
        onAuthSuccess={handleAuthSuccess}
      />
    </>
  );
}
