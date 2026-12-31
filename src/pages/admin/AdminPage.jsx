import "./admin.css";
import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard, LogOut, Calendar, ShoppingBag, Package,
  Store, Scissors, Clock, Plus, Trash2, Lock, Unlock,
  ArrowLeft, Image as ImageIcon, MessageSquare, Menu, X,
  Search, Download, Upload, FileSpreadsheet, AlertTriangle, Minus, RefreshCw,
  Tag, Sparkles
} from 'lucide-react';
import { adminRequest, formatINR } from '../../api.js';
import {
  SHOP_CATEGORIES,
  getSubCategoryOptions,
  parseProductCategory,
  formatProductCategory,
} from '../../../shared/shopCategories.js';
import {
  PER_SERVICE_KEY,
  DOCTOR_SERVICE_ID,
  getEffectiveSchedule,
} from '../../../shared/scheduleHelper.js';
import AlphaTailsLogo from '../../components/AlphaTailsLogo.jsx';

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const INVENTORY_CSV_HEADERS = [
  'name', 'sku', 'category', 'pet_type', 'weight', 'mfd_date', 'exp_date',
  'price', 'mrp', 'stock', 'badge', 'brand', 'description', 'image_url',
];

function parseCSV(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0].map((h) => String(h).trim().toLowerCase().replace(/\s+/g, '_'));
  return nonEmpty.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = cols[idx] !== undefined ? String(cols[idx]).trim() : '';
    });
    return obj;
  });
}

function downloadCSV(filename, headers, rows) {
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const TAB_TITLES = {
  dashboard: 'Dashboard Overview',
  bookings: 'Booking Management',
  orders: 'Orders (Online & Offline)',
  inventory: 'Inventory Management',
  pos: 'Offline Store Sales (POS)',
  services: 'Categories, Services & Prices',
  slots: 'Time Slots & Day Blocking',
  coupons: 'Coupons & Discount Codes',
  offers: 'Special Offers & Promotions',
  media: 'Site Media & Offer Banner',
  messages: 'Customer Messages',
};

export default function AdminPage({ onStorefrontRefresh, onAdminLogout }) {
  const [pin, setPin] = useState(() => sessionStorage.getItem('at_admin_pin') || '');
  const [pinInput, setPinInput] = useState('');
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Search & Filter states
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderSourceFilter, setOrderSourceFilter] = useState('all');
  const [inventorySearch, setInventorySearch] = useState('');

  // Inventory form
  const emptyProdForm = {
    name: '',
    sku: '',
    category: 'Nutrition',
    pet_type: '',
    weight: '',
    mfd_date: '',
    exp_date: '',
    price: '',
    mrp: '',
    stock: '',
    badge: '',
    brand: '',
    description: '',
    image_url: '',
    image: '',
  };
  const [newProd, setNewProd] = useState(emptyProdForm);
  const [editingProd, setEditingProd] = useState(null);

  // Offline POS form
  const [posItems, setPosItems] = useState([{ productId: '', qty: 1 }]);
  const [posCustomer, setPosCustomer] = useState({ customerName: 'Walk-in Customer', phone: '', paymentMethod: 'Store Cash' });

  // Services & Pricing editing
  const [editingService, setEditingService] = useState(null);
  const [newCategory, setNewCategory] = useState({ name: '', description: '', subCategories: '' });
  const [editingSubCat, setEditingSubCat] = useState(null); // { categoryId, subId, name }
  const [newSubCatInputs, setNewSubCatInputs] = useState({});
  const [newService, setNewService] = useState({
    categoryId: 'bathing',
    subCategoryId: '',
    name: '',
    description: '',
    pricingType: 'sized',
    pricesText: 'Small: 500, Medium: 700, Large: 900',
  });

  // Slots & Blocking
  const [newSlotLabel, setNewSlotLabel] = useState('');
  const [manageDate, setManageDate] = useState(todayISO());
  const [scheduleScope, setScheduleScope] = useState('global');

  // Coupons state
  const emptyCouponForm = {
    code: '',
    discountType: 'percent',
    appliesTo: 'both',
    discountValue: '',
    minOrderAmount: '',
    maxDiscount: '',
    expiryDate: '',
    active: true,
  };
  const [couponForm, setCouponForm] = useState(emptyCouponForm);
  const [editingCoupon, setEditingCoupon] = useState(null);

  // Special Offers state
  const emptyOfferForm = {
    title: '',
    description: '',
    badge: 'Special Offer',
    discountText: '',
    discountType: 'percent',
    discountValue: '',
    productIds: [],
    couponCode: '',
    targetLink: '/shop',
    validUntil: '',
    active: true,
  };
  const [offerForm, setOfferForm] = useState(emptyOfferForm);
  const [editingOffer, setEditingOffer] = useState(null);
  const [offerProductSearch, setOfferProductSearch] = useState('');

  // Site Media & Offer Banner
  const [siteImagesForm, setSiteImagesForm] = useState({
    studioRoom: '/images/studio-room.jpg',
    dogBath: '/images/dog-bath.jpg',
    vetPets: '/images/vet-pets.jpg',
    doctorPhoto: '/images/vet-pets.jpg',
    catBathing: '/images/dog-bath.jpg',
    catNailsSanitary: '/images/studio-room.jpg',
    catGrooming: '/images/vet-pets.jpg',
  });
  const [promoBannerForm, setPromoBannerForm] = useState({
    enabled: false,
    image: '',
    productId: '',
  });
  const [codMaxDistanceKm, setCodMaxDistanceKm] = useState(30);
  const [shopCategoriesForm, setShopCategoriesForm] = useState(SHOP_CATEGORIES);
  const [newShopCat, setNewShopCat] = useState({ name: '', subCategories: '' });
  const [newShopSubInputs, setNewShopSubInputs] = useState({});
  const [newShopChildInputs, setNewShopChildInputs] = useState({});
  const [showShopCatManager, setShowShopCatManager] = useState(false);

  function handleInventoryCsvUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsedRows = parseCSV(ev.target?.result || '');
        if (parsedRows.length === 0) {
          setError('CSV file is empty or missing product rows. Download the template format and try again.');
          return;
        }
        const res = await adminRequest(pin, '/api/admin/products/bulk', {
          method: 'POST',
          body: JSON.stringify({ products: parsedRows }),
        });
        await loadAdmin(pin);
        if (onStorefrontRefresh) onStorefrontRefresh();
        flash(`CSV imported! Added: ${res.added}, Updated: ${res.updated}${res.skipped ? `, Skipped: ${res.skipped}` : ''}.`);
      } catch (err) {
        setError(err.message || 'Failed to import CSV file.');
      }
    };
    reader.readAsText(file);
  }

  function compressAndSet(file, maxDim, callback) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        callback(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleImageUpload(file, isEditing) {
    compressAndSet(file, 480, (dataUrl) => {
      if (isEditing) setEditingProd((prev) => ({ ...prev, image_url: dataUrl, image: dataUrl }));
      else setNewProd((prev) => ({ ...prev, image_url: dataUrl, image: dataUrl }));
    });
  }

  const loadAdmin = useCallback(async (activePin) => {
    try {
      const res = await adminRequest(activePin, '/api/admin/overview');
      setData(res);
      if (res.settings?.siteImages) {
        setSiteImagesForm((prev) => ({ ...prev, ...res.settings.siteImages }));
      }
      if (res.settings?.promoBanner) {
        setPromoBannerForm({
          enabled: Boolean(res.settings.promoBanner.enabled),
          image: res.settings.promoBanner.image || '',
          productId: res.settings.promoBanner.productId || '',
        });
      }
      if (Number.isFinite(Number(res.settings?.codMaxDistanceKm)) && Number(res.settings.codMaxDistanceKm) > 0) {
        setCodMaxDistanceKm(Number(res.settings.codMaxDistanceKm));
      }
      if (Array.isArray(res.settings?.shopCategories) && res.settings.shopCategories.length > 0) {
        setShopCategoriesForm(res.settings.shopCategories);
      } else {
        setShopCategoriesForm(SHOP_CATEGORIES);
      }
      setAuthed(true);
      setError('');
    } catch (err) {
      setAuthed(false);
      sessionStorage.removeItem('at_admin_pin');
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (pin) loadAdmin(pin);
  }, [pin, loadAdmin]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    try {
      await adminRequest(pinInput, '/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ pin: pinInput }),
      });
      sessionStorage.setItem('at_admin_pin', pinInput);
      setPin(pinInput);
      setPinInput('');
    } catch (err) {
      setError(err.message);
    }
  }

  function handleLogout() {
    sessionStorage.removeItem('at_admin_pin');
    setPin('');
    setAuthed(false);
    setData(null);
    if (onAdminLogout) onAdminLogout();
  }

  function flash(msg) {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3500);
  }

  async function runAndReload(fn, message) {
    setError('');
    try {
      await fn();
      await loadAdmin(pin);
      if (onStorefrontRefresh) onStorefrontRefresh();
      if (message) flash(message);
    } catch (err) {
      setError(err.message);
    }
  }

  const switchTab = (next) => {
    setTab(next);
    setSidebarOpen(false);
  };

  // Safe derived lists (memoized before early return? Use safe defaults!)
  const products = data?.products || [];
  const bookings = data?.bookings || [];
  const orders = data?.orders || [];
  const categories = data?.categories || [];
  const services = data?.services || [];
  const messages = data?.messages || [];
  const coupons = data?.coupons || [];
  const offers = data?.offers || [];
  const schedule = data?.schedule || { timeSlots: [], blockedDates: [], blockedSlots: {} };

  const today = todayISO();
  const totalRevenue = orders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const todayRevenue = orders
    .filter((o) => o.status !== 'cancelled' && (o.createdAt || '').slice(0, 10) === today)
    .reduce((sum, o) => sum + o.total, 0);
  const pendingBookingsCount = bookings.filter((b) => b.status === 'pending').length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'pending').length;
  const lowStockProducts = products.filter((p) => p.stock <= 5);
  const todaysBookings = bookings.filter((b) => b.date === today && b.status !== 'cancelled');

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        (b.phone || '').toLowerCase().includes(q) ||
        b.petName.toLowerCase().includes(q) ||
        b.serviceName.toLowerCase().includes(q)
      );
    });
  }, [bookings, bookingSearch, bookingStatusFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderSourceFilter !== 'all' && o.source !== orderSourceFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        (o.phone || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderSourceFilter]);

  const filteredProducts = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.pet_type || '').toLowerCase().includes(q) ||
        (p.badge || '').toLowerCase().includes(q)
    );
  }, [products, inventorySearch]);

  const posTotal = posItems.reduce((sum, line) => {
    const prod = products.find((p) => p.id === line.productId);
    return sum + (prod ? prod.price * (Number(line.qty) || 0) : 0);
  }, 0);

  if (!authed) {
    return (
      <div className="admin-login-screen">
        <div className="card" style={{ width: 'min(420px, 100%)', padding: 30, boxShadow: '0 22px 54px rgba(0,0,0,0.28)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <span className="admin-logo-box" style={{ background: '#E0F7FA' }}>
              <AlphaTailsLogo size="100%" color="#000000" />
            </span>
            <div>
              <h2 style={{ color: '#123b36' }}>AlphaTails Studio</h2>
              <span className="muted" style={{ fontSize: '0.85rem' }}>Management Portal</span>
            </div>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Access PIN</label>
              <input
                type="password"
                className="input"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter access PIN"
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', background: '#123b36' }}>
              Sign In
            </button>
          </form>
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <Link to="/" className="muted" style={{ fontSize: '0.88rem' }}>← Back to AlphaTails Storefront</Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'bookings', label: 'Bookings', icon: Calendar, count: pendingBookingsCount || bookings.length, alert: pendingBookingsCount > 0 },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, count: pendingOrdersCount || orders.length, alert: pendingOrdersCount > 0 },
    { id: 'inventory', label: 'Inventory', icon: Package, count: lowStockProducts.length || products.length, alert: lowStockProducts.length > 0 },
    { id: 'pos', label: 'Offline Store POS', icon: Store },
    { id: 'services', label: 'Services & Prices', icon: Scissors },
    { id: 'slots', label: 'Slots & Blocking', icon: Clock },
    { id: 'coupons', label: 'Coupons', icon: Tag, count: coupons.filter((c) => c.active !== false).length },
    { id: 'offers', label: 'Special Offers', icon: Sparkles, count: offers.filter((o) => o.active !== false).length },
    { id: 'media', label: 'Site Media & Banner', icon: ImageIcon },
    { id: 'messages', label: 'Customer Messages', icon: MessageSquare, count: messages.length },
  ];

  return (
    <div className="admin-shell">
      {sidebarOpen && <div className="admin-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Left Sidebar (#123b36) */}
      <aside className={`admin-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="admin-sidebar-brand">
          <div className="admin-brand-link" style={{ cursor: 'default' }}>
            <span className="admin-logo-box">
              <AlphaTailsLogo size="100%" color="#000000" />
            </span>
            <span>
              <span className="admin-brand-title">AlphaTails</span>
              <span className="admin-brand-sub">Admin Workspace</span>
            </span>
          </div>
          <button type="button" className="admin-sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar">
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`admin-nav-btn ${tab === item.id ? 'active' : ''}`}
                onClick={() => switchTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.count !== undefined && item.count > 0 && (
                  <span className={`admin-nav-count ${item.alert ? 'alert' : ''}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <button type="button" className="admin-footer-btn" onClick={handleLogout}>
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button type="button" className="admin-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <div>
              <h1>{TAB_TITLES[tab]}</h1>
              <span className="admin-topbar-sub">
                Today: {today} • DB:{' '}
                <strong>
                  {data?.dbEngine === 'supabase'
                    ? 'Supabase PostgreSQL'
                    : data?.dbEngine === 'kv'
                      ? 'Cloudflare KV'
                      : 'Local Default'}
                </strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
            onClick={() => loadAdmin(pin).then(() => flash('Data refreshed!'))}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </header>

        <div className="admin-content">
          {notice && <div className="alert alert-success">{notice}</div>}
          {error && <div className="alert alert-error">{error}</div>}

          {/* TAB: DASHBOARD */}
          {tab === 'dashboard' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="admin-kpi-grid">
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Total Revenue</span>
                  <span className="admin-kpi-val">{formatINR(totalRevenue)}</span>
                  <span className="admin-kpi-hint">Today: {formatINR(todayRevenue)}</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Today's Bookings</span>
                  <span className="admin-kpi-val">{todaysBookings.length}</span>
                  <span className="admin-kpi-hint">{pendingBookingsCount} pending approval</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Orders (Online + Offline)</span>
                  <span className="admin-kpi-val">{orders.length}</span>
                  <span className="admin-kpi-hint">{pendingOrdersCount} pending fulfillment</span>
                </div>
                <div className="admin-kpi-card">
                  <span className="admin-kpi-label">Low Stock Alerts</span>
                  <span className="admin-kpi-val" style={{ color: lowStockProducts.length ? '#c62828' : '#123b36' }}>
                    {lowStockProducts.length}
                  </span>
                  <span className="admin-kpi-hint">Items with 5 or fewer left</span>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 14 }}>Quick Actions</h3>
                <div className="quick-action-grid">
                  <button type="button" className="quick-action-btn" onClick={() => switchTab('pos')}>
                    <Store size={18} /> Record Offline Sale
                  </button>
                  <button type="button" className="quick-action-btn" onClick={() => switchTab('inventory')}>
                    <Plus size={18} /> Add / Restock Product
                  </button>
                  <button type="button" className="quick-action-btn" onClick={() => switchTab('slots')}>
                    <Lock size={18} /> Block Day / Time Slot
                  </button>
                  <button type="button" className="quick-action-btn" onClick={() => switchTab('media')}>
                    <ImageIcon size={18} /> Toggle Offer Banner
                  </button>
                </div>
              </div>

              {lowStockProducts.length > 0 && (
                <div className="card" style={{ borderColor: '#ef9a9a' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, color: '#c62828' }}>
                    <AlertTriangle size={20} />
                    <h3 style={{ color: '#c62828' }}>Low Stock Products (Action Needed)</h3>
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {lowStockProducts.map((p) => (
                      <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', background: '#fff5f5', borderRadius: 10 }}>
                        <span><strong>{p.name}</strong> ({p.sku})</span>
                        <span className="badge badge-cancelled">{p.stock} left</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid-2">
                <div className="card">
                  <h3 style={{ marginBottom: 12 }}>Recent Bookings</h3>
                  {bookings.length === 0 ? (
                    <p className="muted">No bookings yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {bookings.slice(0, 5).map((b) => (
                        <div key={b.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong>{b.petName} — {b.serviceName}</strong>
                            <span className={`badge badge-${b.status}`}>{b.status}</span>
                          </div>
                          <div className="muted" style={{ fontSize: '0.82rem' }}>
                            {b.date} • {b.timeSlot} • {b.customerName} ({formatINR(b.price)})
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="card">
                  <h3 style={{ marginBottom: 12 }}>Recent Orders</h3>
                  {orders.length === 0 ? (
                    <p className="muted">No orders yet.</p>
                  ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {orders.slice(0, 5).map((o) => (
                        <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 10 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                            <strong>{o.customerName} ({o.source})</strong>
                            <span className={`badge badge-${o.status}`}>{o.status}</span>
                          </div>
                          <div className="muted" style={{ fontSize: '0.82rem' }}>
                            {o.id} • {o.items.length} item(s) • <strong>{formatINR(o.total)}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: BOOKINGS */}
          {tab === 'bookings' && (
            <div>
              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={16} />
                  <input
                    className="input"
                    placeholder="Search customer, pet, phone, service..."
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select className="select" style={{ width: 150 }} value={bookingStatusFilter} onChange={(e) => setBookingStatusFilter(e.target.value)}>
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      downloadCSV(
                        `alphatails-bookings-${today}.csv`,
                        ['ID', 'Date', 'Slot', 'Customer', 'Phone', 'Pet', 'Breed', 'Service', 'Size', 'Price', 'Status'],
                        filteredBookings.map((b) => [b.id, b.date, b.timeSlot, b.customerName, b.phone, b.petName, b.petBreed, b.serviceName, b.size, b.price, b.status])
                      )
                    }
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>ID & Date</th>
                      <th>Customer & Pet</th>
                      <th>Service & Size</th>
                      <th>Price</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.length === 0 ? (
                      <tr><td colSpan={5} className="muted">No matching bookings.</td></tr>
                    ) : filteredBookings.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <strong>{b.date}</strong> <span className="badge badge-teal">{b.timeSlot}</span>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>{b.id}</div>
                        </td>
                        <td>
                          <strong>{b.customerName}</strong> ({b.phone})
                          <div className="muted" style={{ fontSize: '0.84rem' }}>
                            Pet: {b.petName} {b.petBreed ? `• ${b.petBreed}` : ''}
                          </div>
                          {b.notes && <div className="muted" style={{ fontSize: '0.78rem' }}>Note: {b.notes}</div>}
                        </td>
                        <td>
                          <strong>{b.serviceName}</strong>
                          <div className="muted" style={{ fontSize: '0.82rem' }}>{b.categoryName} • {b.size}</div>
                        </td>
                        <td><strong>{formatINR(b.price)}</strong></td>
                        <td>
                          <select
                            className="select"
                            style={{ width: 140 }}
                            value={b.status}
                            onChange={(e) =>
                              runAndReload(
                                () => adminRequest(pin, `/api/admin/bookings/${b.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: e.target.value }),
                                }),
                                `Booking ${b.id} updated.`
                              )
                            }
                          >
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: ORDERS */}
          {tab === 'orders' && (
            <div>
              <div className="admin-toolbar">
                <div className="admin-search">
                  <Search size={16} />
                  <input
                    className="input"
                    placeholder="Search order ID, customer, phone..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <select className="select" style={{ width: 150 }} value={orderSourceFilter} onChange={(e) => setOrderSourceFilter(e.target.value)}>
                    <option value="all">All Sources</option>
                    <option value="online">Online Store</option>
                    <option value="offline">Offline POS</option>
                  </select>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      downloadCSV(
                        `alphatails-orders-${today}.csv`,
                        ['OrderID', 'Source', 'Date', 'Customer', 'Phone', 'Address', 'Items', 'Subtotal', 'Coupon', 'Discount', 'DeliveryFee', 'DistanceKm', 'Total', 'Payment', 'Status'],
                        filteredOrders.map((o) => [
                          o.id, o.source, o.createdAt, o.customerName, o.phone, o.address || '',
                          o.items.map((i) => `${i.name} x${i.qty}`).join('; '),
                          o.subtotal ?? o.total, o.couponCode || '', o.discountAmount || 0,
                          o.deliveryFee || 0, o.deliveryDistanceKm ?? '',
                          o.total, o.paymentMethod, o.status,
                        ])
                      )
                    }
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Order ID & Source</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr><td colSpan={5} className="muted">No matching orders.</td></tr>
                    ) : filteredOrders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.id}</strong>{' '}
                          <span className={`badge ${o.source === 'offline' ? 'badge-teal' : 'badge-confirmed'}`}>
                            {o.source}
                          </span>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>
                            {new Date(o.createdAt).toLocaleString()}
                          </div>
                        </td>
                        <td>
                          <strong>{o.customerName}</strong>
                          {o.phone && <div className="muted" style={{ fontSize: '0.82rem' }}>{o.phone}</div>}
                          {o.address && <div className="muted" style={{ fontSize: '0.8rem' }}>{o.address}</div>}
                        </td>
                        <td>
                          {o.items.map((it) => (
                            <div key={it.productId} style={{ fontSize: '0.85rem' }}>
                              {it.name} × {it.qty} ({formatINR(it.price * it.qty)})
                            </div>
                          ))}
                        </td>
                        <td>
                          <strong>{formatINR(o.total)}</strong>
                          {(Number(o.discountAmount) > 0 || Number(o.deliveryFee) > 0) && (
                            <div className="muted" style={{ fontSize: '0.75rem', marginTop: 2 }}>
                              Sub: {formatINR(o.subtotal ?? o.total)}
                              {Number(o.discountAmount) > 0 ? ` • Disc: -${formatINR(o.discountAmount)}` : ''}
                              {Number(o.deliveryFee) > 0 ? ` • Del: +${formatINR(o.deliveryFee)}${o.deliveryDistanceKm != null ? ` (${o.deliveryDistanceKm} km)` : ''}` : ''}
                            </div>
                          )}
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ width: 150 }}
                            value={o.status}
                            onChange={(e) =>
                              runAndReload(
                                () => adminRequest(pin, `/api/admin/orders/${o.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ status: e.target.value }),
                                }),
                                `Order ${o.id} updated.`
                              )
                            }
                          >
                            <option value="pending">Pending</option>
                            <option value="processing">Processing</option>
                            <option value="packed">Packed (Lock Cancel)</option>
                            <option value="shipped">Shipped</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled (Restock)</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: INVENTORY */}
          {tab === 'inventory' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, background: 'linear-gradient(135deg, #ffffff 0%, #f0faf9 100%)' }}>
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <FileSpreadsheet size={18} color="#123b36" /> Bulk CSV Import / Export
                  </h3>
                  <p className="muted" style={{ fontSize: '0.86rem' }}>
                    Download the template CSV, fill in your products in Excel/Google Sheets, and upload it here. Matching SKUs are automatically updated.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      downloadCSV(
                        'alphatails-inventory-template.csv',
                        INVENTORY_CSV_HEADERS,
                        [[
                          'Oatmeal Soothing Shampoo', 'AT-SHM-01', 'Bath & Care', 'Dog', '500ml',
                          '2026-01-15', '2028-01-15', '499', '599', '25', 'Bestseller',
                          'AlphaTails', 'Gentle pH-balanced oatmeal shampoo for sensitive skin.',
                          'https://example.com/shampoo.jpg',
                        ]]
                      )
                    }
                  >
                    <Download size={14} /> Download Format (CSV)
                  </button>
                  <label className="btn btn-primary btn-sm" style={{ background: '#123b36', cursor: 'pointer', marginBottom: 0 }}>
                    <Upload size={14} /> Upload CSV File
                    <input type="file" accept=".csv,text/csv" hidden onChange={handleInventoryCsvUpload} />
                  </label>
                </div>
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ marginBottom: 4 }}>Manage Shop Categories & Sub-Categories ({shopCategoriesForm.length})</h3>
                    <p className="muted" style={{ fontSize: '0.84rem', margin: 0 }}>
                      Add, rename, or remove categories and sub-categories for your Shop page & Inventory dropdowns.
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setShowShopCatManager((v) => !v)}
                    >
                      {showShopCatManager ? 'Hide' : 'Manage Shop Categories'}
                    </button>
                    {showShopCatManager && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        style={{ background: '#123b36' }}
                        onClick={() =>
                          runAndReload(
                            () => adminRequest(pin, '/api/admin/settings/media', {
                              method: 'PUT',
                              body: JSON.stringify({ shopCategories: shopCategoriesForm }),
                            }),
                            'Shop categories & sub-categories saved!'
                          )
                        }
                      >
                        Save Shop Categories
                      </button>
                    )}
                  </div>
                </div>

                {showShopCatManager && (
                  <div style={{ marginTop: 16, display: 'grid', gap: 14 }}>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = newShopCat.name.trim();
                        if (!name) return;
                        if (shopCategoriesForm.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
                          setError(`Shop category "${name}" already exists.`);
                          return;
                        }
                        const subs = newShopCat.subCategories
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((s) => ({ name: s }));
                        setShopCategoriesForm((prev) => [...prev, { name, subCategories: subs }]);
                        setNewShopCat({ name: '', subCategories: '' });
                        setNotice(`Added "${name}" — click "Save Shop Categories" to publish.`);
                      }}
                      style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}
                    >
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 180 }}
                        required
                        placeholder="New shop category (e.g. Health Care)"
                        value={newShopCat.name}
                        onChange={(e) => setNewShopCat((p) => ({ ...p, name: e.target.value }))}
                      />
                      <input
                        className="input"
                        style={{ flex: 1.4, minWidth: 200 }}
                        placeholder="Sub-categories, comma-separated (optional)"
                        value={newShopCat.subCategories}
                        onChange={(e) => setNewShopCat((p) => ({ ...p, subCategories: e.target.value }))}
                      />
                      <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                        <Plus size={14} /> Add Category
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          if (!window.confirm('Reset Shop categories back to the default 8 categories?')) return;
                          setShopCategoriesForm(SHOP_CATEGORIES);
                          setNotice('Reset to defaults — click "Save Shop Categories" to apply.');
                        }}
                      >
                        Reset Defaults
                      </button>
                    </form>

                    <div className="grid-3" style={{ gap: 12 }}>
                      {shopCategoriesForm.map((cat, catIdx) => (
                        <div key={`${cat.name}-${catIdx}`} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, background: '#fff' }}>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
                            <input
                              className="input"
                              style={{ padding: '5px 8px', fontSize: '0.88rem', fontWeight: 700, flex: 1, minWidth: 0 }}
                              value={cat.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setShopCategoriesForm((prev) => prev.map((item, i) => (i === catIdx ? { ...item, name: val } : item)));
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              title={`Delete "${cat.name}"`}
                              onClick={() => {
                                if (!window.confirm(`Remove shop category "${cat.name}"?`)) return;
                                setShopCategoriesForm((prev) => prev.filter((_, i) => i !== catIdx));
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          <div style={{ display: 'grid', gap: 8, marginBottom: 8 }}>
                            {(cat.subCategories || []).map((sc, scIdx) => {
                              const childKey = `${catIdx}-${scIdx}`;
                              const children = Array.isArray(sc.children) ? sc.children : [];
                              const addChild = () => {
                                const childName = (newShopChildInputs[childKey] || '').trim();
                                if (!childName) return;
                                setShopCategoriesForm((prev) =>
                                  prev.map((item, i) =>
                                    i === catIdx
                                      ? {
                                          ...item,
                                          subCategories: item.subCategories.map((sub, j) =>
                                            j === scIdx
                                              ? { ...sub, children: [...(Array.isArray(sub.children) ? sub.children : []), childName] }
                                              : sub
                                          ),
                                        }
                                      : item
                                  )
                                );
                                setNewShopChildInputs((prev) => ({ ...prev, [childKey]: '' }));
                              };
                              return (
                                <div key={`${sc.name}-${scIdx}`} style={{ background: '#f7fbfa', border: '1px solid rgba(18,59,54,0.1)', borderRadius: 8, padding: 6 }}>
                                  <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                                    <input
                                      className="input"
                                      style={{ padding: '4px 8px', fontSize: '0.8rem', fontWeight: 600, flex: 1, minWidth: 0 }}
                                      value={sc.name}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setShopCategoriesForm((prev) =>
                                          prev.map((item, i) =>
                                            i === catIdx
                                              ? {
                                                  ...item,
                                                  subCategories: item.subCategories.map((sub, j) => (j === scIdx ? { ...sub, name: val } : sub)),
                                                }
                                              : item
                                          )
                                        );
                                      }}
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      style={{ padding: '2px 6px' }}
                                      title="Remove sub-category"
                                      onClick={() =>
                                        setShopCategoriesForm((prev) =>
                                          prev.map((item, i) =>
                                            i === catIdx
                                              ? { ...item, subCategories: item.subCategories.filter((_, j) => j !== scIdx) }
                                              : item
                                          )
                                        )
                                      }
                                    >
                                      <X size={12} />
                                    </button>
                                  </div>

                                  {children.length > 0 && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                                      {children.map((ch, chIdx) => (
                                        <span
                                          key={`${ch}-${chIdx}`}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            background: '#ffffff',
                                            border: '1px solid rgba(0,121,107,0.28)',
                                            color: '#123b36',
                                            borderRadius: 999,
                                            padding: '2px 7px',
                                            fontSize: '0.73rem',
                                            fontWeight: 600,
                                          }}
                                        >
                                          {ch}
                                          <button
                                            type="button"
                                            title={`Remove "${ch}"`}
                                            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: '#64748b', display: 'inline-flex' }}
                                            onClick={() =>
                                              setShopCategoriesForm((prev) =>
                                                prev.map((item, i) =>
                                                  i === catIdx
                                                    ? {
                                                        ...item,
                                                        subCategories: item.subCategories.map((sub, j) =>
                                                          j === scIdx
                                                            ? { ...sub, children: (sub.children || []).filter((_, k) => k !== chIdx) }
                                                            : sub
                                                        ),
                                                      }
                                                    : item
                                                )
                                              )
                                            }
                                          >
                                            <X size={10} />
                                          </button>
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
                                    <input
                                      className="input"
                                      style={{ padding: '3px 7px', fontSize: '0.74rem', flex: 1, minWidth: 0 }}
                                      placeholder="Add nested sub-category..."
                                      value={newShopChildInputs[childKey] || ''}
                                      onChange={(e) => setNewShopChildInputs((prev) => ({ ...prev, [childKey]: e.target.value }))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          addChild();
                                        }
                                      }}
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-outline"
                                      style={{ padding: '2px 6px' }}
                                      title="Add nested sub-category"
                                      onClick={addChild}
                                    >
                                      <Plus size={11} />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div style={{ display: 'flex', gap: 6 }}>
                            <input
                              className="input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem', flex: 1, minWidth: 0 }}
                              placeholder="Add sub-category..."
                              value={newShopSubInputs[catIdx] || ''}
                              onChange={(e) => setNewShopSubInputs((prev) => ({ ...prev, [catIdx]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const subName = (newShopSubInputs[catIdx] || '').trim();
                                  if (!subName) return;
                                  setShopCategoriesForm((prev) =>
                                    prev.map((item, i) =>
                                      i === catIdx
                                        ? { ...item, subCategories: [...(item.subCategories || []), { name: subName }] }
                                        : item
                                    )
                                  );
                                  setNewShopSubInputs((prev) => ({ ...prev, [catIdx]: '' }));
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              style={{ padding: '3px 7px' }}
                              onClick={() => {
                                const subName = (newShopSubInputs[catIdx] || '').trim();
                                if (!subName) return;
                                setShopCategoriesForm((prev) =>
                                  prev.map((item, i) =>
                                    i === catIdx
                                      ? { ...item, subCategories: [...(item.subCategories || []), { name: subName }] }
                                      : item
                                  )
                                );
                                setNewShopSubInputs((prev) => ({ ...prev, [catIdx]: '' }));
                              }}
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 14 }}>{editingProd ? `Edit Product: ${editingProd.name}` : 'Add New Product'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingProd) {
                      const payload = { ...editingProd, image: editingProd.image_url || editingProd.image || '' };
                      runAndReload(
                        () => adminRequest(pin, `/api/admin/products/${editingProd.id}`, {
                          method: 'PUT',
                          body: JSON.stringify(payload),
                        }),
                        'Product updated!'
                      ).then(() => setEditingProd(null));
                    } else {
                      const payload = { ...newProd, image: newProd.image_url || newProd.image || '' };
                      runAndReload(
                        () => adminRequest(pin, '/api/admin/products', {
                          method: 'POST',
                          body: JSON.stringify(payload),
                        }),
                        'Product added to inventory!'
                      ).then(() => setNewProd(emptyProdForm));
                    }
                  }}
                >
                  {(() => {
                    const form = editingProd || newProd;
                    const setField = (key, val) =>
                      editingProd
                        ? setEditingProd((prev) => ({ ...prev, [key]: val }))
                        : setNewProd((prev) => ({ ...prev, [key]: val }));
                    return (
                      <div className="grid-3" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label>name (Product Name) *</label>
                          <input className="input" required value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="e.g. Royal Canin Adult Dog Food" />
                        </div>
                        <div className="form-group">
                          <label>sku</label>
                          <input className="input" value={form.sku} onChange={(e) => setField('sku', e.target.value)} placeholder="Auto if empty" />
                        </div>
                        {(() => {
                          const parsedCat = parseProductCategory(form.category);
                          const isKnownMain = shopCategoriesForm.some((c) => c.name === parsedCat.main);
                          const selectedMain = isKnownMain ? parsedCat.main : '';
                          const subOptions = getSubCategoryOptions(selectedMain, shopCategoriesForm);
                          return (
                            <>
                              <div className="form-group">
                                <label>1. Category *</label>
                                <select
                                  className="select"
                                  required
                                  value={selectedMain}
                                  onChange={(e) => {
                                    const nextMain = e.target.value;
                                    setField('category', nextMain);
                                  }}
                                >
                                  <option value="">-- Select Category --</option>
                                  {shopCategoriesForm.map((c) => (
                                    <option key={c.name} value={c.name}>{c.name}</option>
                                  ))}
                                </select>
                                {!isKnownMain && form.category && (
                                  <span className="muted" style={{ fontSize: '0.74rem' }}>
                                    Current: {form.category}
                                  </span>
                                )}
                              </div>
                              <div className="form-group">
                                <label>2. Sub-Category {subOptions.length > 0 ? '' : '(none)'}</label>
                                <select
                                  className="select"
                                  disabled={!selectedMain || subOptions.length === 0}
                                  value={subOptions.includes(parsedCat.subPath) ? parsedCat.subPath : ''}
                                  onChange={(e) => {
                                    const nextSub = e.target.value;
                                    const combined = formatProductCategory(selectedMain, nextSub);
                                    if (editingProd) {
                                      setEditingProd((prev) => ({
                                        ...prev,
                                        category: combined,
                                        pet_type: selectedMain === 'Pet Food'
                                          ? (nextSub.startsWith('Dog Food') ? 'Dog' : nextSub.startsWith('Cat Food') ? 'Cat' : nextSub.startsWith('Exotic Food') ? 'Exotic' : prev.pet_type)
                                          : prev.pet_type,
                                      }));
                                    } else {
                                      setNewProd((prev) => ({
                                        ...prev,
                                        category: combined,
                                        pet_type: selectedMain === 'Pet Food'
                                          ? (nextSub.startsWith('Dog Food') ? 'Dog' : nextSub.startsWith('Cat Food') ? 'Cat' : nextSub.startsWith('Exotic Food') ? 'Exotic' : prev.pet_type)
                                          : prev.pet_type,
                                      }));
                                    }
                                  }}
                                >
                                  <option value="">
                                    {!selectedMain
                                      ? '-- Select Category first --'
                                      : subOptions.length === 0
                                        ? 'No sub-categories'
                                        : '-- Select Sub-Category --'}
                                  </option>
                                  {subOptions.map((opt) => (
                                    <option key={opt} value={opt}>{opt}</option>
                                  ))}
                                </select>
                              </div>
                            </>
                          );
                        })()}
                        <div className="form-group">
                          <label>pet_type</label>
                          <input className="input" list="pet-type-options" value={form.pet_type} onChange={(e) => setField('pet_type', e.target.value)} placeholder="e.g. Dog, Cat, All Pets" />
                          <datalist id="pet-type-options">
                            <option value="Dog" />
                            <option value="Cat" />
                            <option value="Puppy" />
                            <option value="Kitten" />
                            <option value="Bird" />
                            <option value="All Pets" />
                          </datalist>
                        </div>
                        <div className="form-group">
                          <label>weight</label>
                          <input className="input" value={form.weight} onChange={(e) => setField('weight', e.target.value)} placeholder="e.g. 500ml, 3kg, 150g" />
                        </div>
                        <div className="form-group">
                          <label>brand</label>
                          <input className="input" value={form.brand} onChange={(e) => setField('brand', e.target.value)} placeholder="e.g. AlphaTails, Drools" />
                        </div>
                        <div className="form-group">
                          <label>mfd_date</label>
                          <input type="date" className="input" value={form.mfd_date} onChange={(e) => setField('mfd_date', e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>exp_date</label>
                          <input type="date" className="input" value={form.exp_date} onChange={(e) => setField('exp_date', e.target.value)} />
                        </div>
                        <div className="form-group">
                          <label>badge</label>
                          <input className="input" list="badge-options" value={form.badge} onChange={(e) => setField('badge', e.target.value)} placeholder="e.g. Bestseller, New, Sale" />
                          <datalist id="badge-options">
                            <option value="Bestseller" />
                            <option value="Popular" />
                            <option value="New" />
                            <option value="Sale" />
                            <option value="Vet Recommended" />
                          </datalist>
                        </div>
                        <div className="form-group">
                          <label>price (₹) *</label>
                          <input type="number" className="input" required min="0" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="Selling price" />
                        </div>
                        <div className="form-group">
                          <label>mrp (₹)</label>
                          <input type="number" className="input" min="0" value={form.mrp} onChange={(e) => setField('mrp', e.target.value)} placeholder="Original MRP" />
                        </div>
                        <div className="form-group">
                          <label>stock *</label>
                          <input type="number" className="input" required min="0" value={form.stock} onChange={(e) => setField('stock', e.target.value)} placeholder="Quantity" />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                          <label>description</label>
                          <input className="input" value={form.description} onChange={(e) => setField('description', e.target.value)} placeholder="Product details, ingredients, usage notes..." />
                        </div>
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                          <label>image_url (Paste URL or Upload Photo)</label>
                          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                            <input
                              className="input"
                              style={{ flex: 1, minWidth: 220 }}
                              placeholder="https://example.com/product.jpg (or upload below)"
                              value={form.image_url || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (editingProd) setEditingProd((prev) => ({ ...prev, image_url: val, image: val }));
                                else setNewProd((prev) => ({ ...prev, image_url: val, image: val }));
                              }}
                            />
                            <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                              Upload Image
                              <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e.target.files?.[0], Boolean(editingProd))} />
                            </label>
                            {form.image_url && (
                              <img src={form.image_url} alt="Preview" style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }} />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                      <Plus size={15} /> {editingProd ? 'Save Changes' : 'Add Product'}
                    </button>
                    {editingProd && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingProd(null)}>Cancel</button>
                    )}
                  </div>
                </form>
              </div>

              <div>
                <div className="admin-toolbar">
                  <div className="admin-search">
                    <Search size={16} />
                    <input className="input" placeholder="Search inventory by name, SKU, category, brand, pet type..." value={inventorySearch} onChange={(e) => setInventorySearch(e.target.value)} />
                  </div>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() =>
                      downloadCSV(
                        `alphatails-inventory-${today}.csv`,
                        INVENTORY_CSV_HEADERS,
                        filteredProducts.map((p) => [
                          p.name, p.sku, p.category, p.pet_type || '', p.weight || '',
                          p.mfd_date || '', p.exp_date || '', p.price, p.mrp || '',
                          p.stock, p.badge || '', p.brand || '', p.description || '',
                          p.image_url || p.image || '',
                        ])
                      )
                    }
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>SKU & Name</th>
                        <th>Details</th>
                        <th>Price / MRP</th>
                        <th>Quick Stock Adjust</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProducts.map((p) => {
                        const img = p.image_url || p.image;
                        return (
                          <tr key={p.id}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                {img && <img src={img} alt={p.name} style={{ width: 42, height: 42, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }} />}
                                <div>
                                  <strong>{p.name}</strong>{' '}
                                  {p.badge && <span className="badge badge-teal">{p.badge}</span>}
                                  <div className="muted" style={{ fontSize: '0.78rem' }}>
                                    {p.sku}{p.brand ? ` • ${p.brand}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <div style={{ fontSize: '0.84rem' }}>{p.category}</div>
                              <div className="muted" style={{ fontSize: '0.78rem' }}>
                                {[p.pet_type, p.weight].filter(Boolean).join(' • ') || '—'}
                              </div>
                              {(p.mfd_date || p.exp_date) && (
                                <div className="muted" style={{ fontSize: '0.75rem' }}>
                                  {p.mfd_date ? `MFD: ${p.mfd_date}` : ''}{p.mfd_date && p.exp_date ? ' | ' : ''}{p.exp_date ? `EXP: ${p.exp_date}` : ''}
                                </div>
                              )}
                            </td>
                            <td>
                              <strong>{formatINR(p.price)}</strong>
                              {Number(p.mrp) > Number(p.price) && (
                                <div className="muted" style={{ fontSize: '0.78rem', textDecoration: 'line-through' }}>
                                  MRP: {formatINR(p.mrp)}
                                </div>
                              )}
                            </td>
                            <td>
                              <div className="stock-stepper">
                                <button
                                  type="button"
                                  className="stock-step-btn"
                                  disabled={p.stock <= 0}
                                  onClick={() =>
                                    runAndReload(
                                      () => adminRequest(pin, `/api/admin/products/${p.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ stock: Math.max(0, p.stock - 1) }),
                                      }),
                                      `Stock updated for ${p.name}`
                                    )
                                  }
                                >
                                  <Minus size={13} />
                                </button>
                                <span className={`badge ${p.stock <= 5 ? 'badge-pending' : 'badge-completed'}`}>
                                  {p.stock} units
                                </span>
                                <button
                                  type="button"
                                  className="stock-step-btn"
                                  onClick={() =>
                                    runAndReload(
                                      () => adminRequest(pin, `/api/admin/products/${p.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ stock: p.stock + 1 }),
                                      }),
                                      `Stock updated for ${p.name}`
                                    )
                                  }
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline"
                                  onClick={() =>
                                    setEditingProd({
                                      ...emptyProdForm,
                                      ...p,
                                      pet_type: p.pet_type || '',
                                      weight: p.weight || '',
                                      mfd_date: p.mfd_date || '',
                                      exp_date: p.exp_date || '',
                                      mrp: p.mrp ?? '',
                                      brand: p.brand || '',
                                      badge: p.badge || '',
                                      description: p.description || '',
                                      image_url: p.image_url || p.image || '',
                                      image: p.image_url || p.image || '',
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button type="button" className="btn btn-sm btn-danger" onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/products/${p.id}`, { method: 'DELETE' }), 'Product deleted.')}>
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: OFFLINE POS */}
          {tab === 'pos' && (
            <div className="card">
              <h3 style={{ marginBottom: 8 }}>Offline Store Sales (POS Inventory Input)</h3>
              <p className="muted" style={{ marginBottom: 18 }}>
                Record walk-in store purchases here. Stock is automatically deducted from your live inventory.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const validItems = posItems.filter((i) => i.productId && i.qty > 0);
                  runAndReload(
                    () => adminRequest(pin, '/api/admin/offline-sale', {
                      method: 'POST',
                      body: JSON.stringify({ ...posCustomer, items: validItems }),
                    }),
                    'Offline store sale recorded & inventory updated!'
                  ).then(() => setPosItems([{ productId: '', qty: 1 }]));
                }}
              >
                <div className="grid-3" style={{ gap: 12, marginBottom: 14 }}>
                  <div className="form-group">
                    <label>Customer Name</label>
                    <input className="input" value={posCustomer.customerName} onChange={(e) => setPosCustomer({ ...posCustomer, customerName: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Phone (optional)</label>
                    <input className="input" value={posCustomer.phone} onChange={(e) => setPosCustomer({ ...posCustomer, phone: e.target.value })} />
                  </div>
                  <div className="form-group">
                    <label>Payment Method</label>
                    <select className="select" value={posCustomer.paymentMethod} onChange={(e) => setPosCustomer({ ...posCustomer, paymentMethod: e.target.value })}>
                      <option>Store Cash</option>
                      <option>Store UPI</option>
                      <option>Card</option>
                    </select>
                  </div>
                </div>

                {posItems.map((line, idx) => (
                  <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
                    <select
                      className="select"
                      style={{ flex: 2, minWidth: 220 }}
                      required
                      value={line.productId}
                      onChange={(e) => {
                        const next = [...posItems];
                        next[idx].productId = e.target.value;
                        setPosItems(next);
                      }}
                    >
                      <option value="">-- Select Product --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id} disabled={p.stock <= 0}>
                          {p.name} — {formatINR(p.price)} (Stock: {p.stock})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      className="input"
                      style={{ width: 90 }}
                      min="1"
                      value={line.qty}
                      onChange={(e) => {
                        const next = [...posItems];
                        next[idx].qty = Number(e.target.value);
                        setPosItems(next);
                      }}
                    />
                    {posItems.length > 1 && (
                      <button type="button" className="btn btn-sm btn-danger" onClick={() => setPosItems(posItems.filter((_, i) => i !== idx))}>
                        Remove
                      </button>
                    )}
                  </div>
                ))}

                <div style={{ background: 'var(--brand-light)', padding: 14, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0' }}>
                  <strong>Total Bill Preview</strong>
                  <span className="price-tag">{formatINR(posTotal)}</span>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setPosItems([...posItems, { productId: '', qty: 1 }])}>
                    <Plus size={15} /> Add Another Item
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                    Record Offline Sale ({formatINR(posTotal)})
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* TAB: SERVICES & PRICES */}
          {tab === 'services' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="card">
                <h3 style={{ marginBottom: 12 }}>Manage Categories (Add, Rename, Delete)</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runAndReload(
                      () => adminRequest(pin, '/api/admin/categories', {
                        method: 'POST',
                        body: JSON.stringify(newCategory),
                      }),
                      `Category "${newCategory.name}" added!`
                    ).then(() => setNewCategory({ name: '', description: '', subCategories: '' }));
                  }}
                  style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}
                >
                  <input className="input" style={{ flex: 1, minWidth: 170 }} required placeholder="New category name (e.g. Spa & Massage)" value={newCategory.name} onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })} />
                  <input className="input" style={{ flex: 1, minWidth: 170 }} placeholder="Sub-category (optional, e.g. Dog, Cat)" value={newCategory.subCategories} onChange={(e) => setNewCategory({ ...newCategory, subCategories: e.target.value })} />
                  <input className="input" style={{ flex: 1.2, minWidth: 180 }} placeholder="Short description (optional)" value={newCategory.description} onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })} />
                  <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                    <Plus size={15} /> Add Category
                  </button>
                </form>

                <div className="grid-3" style={{ gap: 12 }}>
                  {categories.map((c) => {
                    const subCats = Array.isArray(c.subCategories) ? c.subCategories : [];
                    return (
                      <div key={c.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, background: '#fff' }}>
                        <div className="form-group" style={{ marginBottom: 8 }}>
                          <label>Category Name</label>
                          <input
                            className="input"
                            defaultValue={c.name}
                            onBlur={(e) => {
                              if (e.target.value.trim() && e.target.value.trim() !== c.name) {
                                runAndReload(
                                  () => adminRequest(pin, `/api/admin/categories/${c.id}`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ name: e.target.value.trim() }),
                                  }),
                                  'Category renamed!'
                                );
                              }
                            }}
                          />
                        </div>
                        <div style={{ marginBottom: 10 }}>
                          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--muted)', marginBottom: 6 }}>
                            Sub-Categories
                          </label>
                          {subCats.length > 0 && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                              {subCats.map((sub) => {
                                const isEditingSub = editingSubCat?.categoryId === c.id && editingSubCat?.subId === sub.id;
                                if (isEditingSub) {
                                  const saveSub = () => {
                                    const trimmed = editingSubCat.name.trim();
                                    if (!trimmed) return;
                                    runAndReload(
                                      () => adminRequest(pin, `/api/admin/categories/${c.id}/subcategories/${sub.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ name: trimmed }),
                                      }),
                                      `Sub-category renamed to "${trimmed}"!`
                                    ).then(() => setEditingSubCat(null));
                                  };
                                  return (
                                    <div key={sub.id} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                                      <input
                                        className="input"
                                        autoFocus
                                        style={{ padding: '4px 8px', fontSize: '0.82rem', flex: 1, minWidth: 0 }}
                                        value={editingSubCat.name}
                                        onChange={(e) => setEditingSubCat({ ...editingSubCat, name: e.target.value })}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') { e.preventDefault(); saveSub(); }
                                          if (e.key === 'Escape') setEditingSubCat(null);
                                        }}
                                      />
                                      <button type="button" className="btn btn-sm btn-primary" style={{ background: '#123b36', padding: '4px 8px', fontSize: '0.76rem' }} onClick={saveSub}>
                                        Save
                                      </button>
                                      <button type="button" className="btn btn-sm btn-outline" style={{ padding: '4px 7px' }} title="Cancel" onClick={() => setEditingSubCat(null)}>
                                        <X size={12} />
                                      </button>
                                    </div>
                                  );
                                }
                                return (
                                  <div key={sub.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 8px', borderRadius: 8, background: '#f4f9f8', border: '1px solid var(--border)' }}>
                                    <span style={{ fontSize: '0.84rem', fontWeight: 500, color: '#123b36', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub.name}</span>
                                    <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-outline"
                                        style={{ padding: '2px 7px', fontSize: '0.74rem' }}
                                        onClick={() => setEditingSubCat({ categoryId: c.id, subId: sub.id, name: sub.name })}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="btn btn-sm btn-danger"
                                        style={{ padding: '2px 6px' }}
                                        title={`Delete sub-category "${sub.name}"`}
                                        onClick={() => {
                                          if (!window.confirm(`Delete sub-category "${sub.name}" from "${c.name}"?`)) return;
                                          runAndReload(
                                            () => adminRequest(pin, `/api/admin/categories/${c.id}/subcategories/${sub.id}`, { method: 'DELETE' }),
                                            `Sub-category "${sub.name}" deleted.`
                                          );
                                        }}
                                      >
                                        <X size={12} />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          <div style={{ display: 'flex', gap: 6 }}>
                            <input
                              className="input"
                              style={{ padding: '5px 8px', fontSize: '0.82rem', flex: 1, minWidth: 0 }}
                              placeholder="Add sub-category..."
                              value={newSubCatInputs[c.id] || ''}
                              onChange={(e) => setNewSubCatInputs({ ...newSubCatInputs, [c.id]: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  const name = (newSubCatInputs[c.id] || '').trim();
                                  if (!name) return;
                                  runAndReload(
                                    () => adminRequest(pin, `/api/admin/categories/${c.id}/subcategories`, {
                                      method: 'POST',
                                      body: JSON.stringify({ name }),
                                    }),
                                    `Sub-category "${name}" added!`
                                  ).then(() => setNewSubCatInputs((prev) => ({ ...prev, [c.id]: '' })));
                                }
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-sm btn-outline"
                              style={{ padding: '4px 8px', flexShrink: 0 }}
                              title="Add sub-category"
                              onClick={() => {
                                const name = (newSubCatInputs[c.id] || '').trim();
                                if (!name) return;
                                runAndReload(
                                  () => adminRequest(pin, `/api/admin/categories/${c.id}/subcategories`, {
                                    method: 'POST',
                                    body: JSON.stringify({ name }),
                                  }),
                                  `Sub-category "${name}" added!`
                                ).then(() => setNewSubCatInputs((prev) => ({ ...prev, [c.id]: '' })));
                              }}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span className="muted" style={{ fontSize: '0.78rem' }}>Blur input to auto-save</span>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            title="Delete category"
                            onClick={() => {
                              const count = services.filter((s) => s.categoryId === c.id).length;
                              const msg = count > 0
                                ? `Delete category "${c.name}" and its ${count} service(s)?`
                                : `Delete category "${c.name}"?`;
                              if (!window.confirm(msg)) return;
                              runAndReload(() => adminRequest(pin, `/api/admin/categories/${c.id}`, { method: 'DELETE' }), `Category "${c.name}" deleted.`);
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 12 }}>Add New Service</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const activeCatId = categories.some((c) => c.id === newService.categoryId)
                      ? newService.categoryId
                      : (categories[0]?.id || '');
                    const rawPrices = String(newService.pricesText || '').trim();
                    const prices = {};
                    const parseNum = (str) => Number(String(str).replace(/[₹,/\-\s]/g, ''));
                    if (rawPrices && !rawPrices.includes(':') && !rawPrices.includes(',')) {
                      const amount = parseNum(rawPrices);
                      if (Number.isFinite(amount) && amount >= 0) prices.Standard = amount;
                    } else {
                      for (const pair of rawPrices.split(',')) {
                        const trimmed = pair.trim();
                        if (!trimmed) continue;
                        if (trimmed.includes(':')) {
                          const [k, v] = trimmed.split(':');
                          const amount = parseNum(v);
                          if (k?.trim() && Number.isFinite(amount) && amount >= 0) {
                            prices[k.trim()] = amount;
                          }
                        } else {
                          const amount = parseNum(trimmed);
                          if (Number.isFinite(amount) && amount >= 0) {
                            prices.Standard = amount;
                          }
                        }
                      }
                    }
                    if (!activeCatId) {
                      setError('Please select or add a category first.');
                      return;
                    }
                    if (Object.keys(prices).length === 0) {
                      setError('Please enter a valid price — e.g. "799" or "Small: 500, Medium: 700, Large: 900".');
                      return;
                    }
                    const pricingType = Object.keys(prices).length === 1 && prices.Standard !== undefined ? 'flat' : 'sized';
                    runAndReload(
                      () => adminRequest(pin, '/api/admin/services', {
                        method: 'POST',
                        body: JSON.stringify({
                          categoryId: activeCatId,
                          subCategoryId: newService.subCategoryId || '',
                          name: newService.name,
                          description: newService.description,
                          pricingType,
                          prices,
                        }),
                      }),
                      'New service added!'
                    ).then(() => setNewService({ ...newService, categoryId: activeCatId, name: '', description: '', subCategoryId: '' }));
                  }}
                >
                  <div className="grid-3" style={{ gap: 12 }}>
                    <div className="form-group">
                      <label>Category</label>
                      <select
                        className="select"
                        value={categories.some((c) => c.id === newService.categoryId) ? newService.categoryId : (categories[0]?.id || '')}
                        onChange={(e) => setNewService({ ...newService, categoryId: e.target.value, subCategoryId: '' })}
                      >
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Sub-Category (optional)</label>
                      <select
                        className="select"
                        value={newService.subCategoryId}
                        onChange={(e) => setNewService({ ...newService, subCategoryId: e.target.value })}
                      >
                        <option value="">None</option>
                        {(categories.find((c) => c.id === (categories.some((x) => x.id === newService.categoryId) ? newService.categoryId : categories[0]?.id))?.subCategories || []).map((sub) => (
                          <option key={sub.id} value={sub.id}>{sub.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Service Name *</label>
                      <input className="input" required value={newService.name} onChange={(e) => setNewService({ ...newService, name: e.target.value })} placeholder="e.g. 7 in 1 Vaccine" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Description (optional)</label>
                    <input
                      className="input"
                      value={newService.description}
                      onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                      placeholder="Short details about this service..."
                    />
                  </div>
                  <div className="form-group">
                    <label>Price (₹) *</label>
                    <input
                      className="input"
                      required
                      value={newService.pricesText}
                      onChange={(e) => setNewService({ ...newService, pricesText: e.target.value })}
                      placeholder="e.g. 799  OR  Small: 500, Medium: 700, Large: 900"
                    />
                    <span className="muted" style={{ fontSize: '0.78rem' }}>
                      Enter a single price like <strong>799</strong>, or sized prices like <strong>Small: 500, Medium: 700, Large: 900</strong>.
                    </span>
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                    <Plus size={15} /> Add Service
                  </button>
                </form>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Service Name</th>
                      <th>Category / Sub-Category</th>
                      <th>Pricing</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {services.map((s) => {
                      const cat = categories.find((c) => c.id === s.categoryId);
                      const sub = (cat?.subCategories || []).find((sc) => sc.id === s.subCategoryId);
                      const isEditing = editingService?.id === s.id;
                      return (
                        <Fragment key={s.id}>
                          <tr style={isEditing ? { background: '#eef5f4' } : undefined}>
                            <td>
                              <strong>{s.name}</strong>
                              <div className="muted" style={{ fontSize: '0.8rem' }}>{s.description}</div>
                            </td>
                            <td>
                              <div>{cat?.name || s.categoryId}</div>
                              {sub && <span className="badge badge-teal" style={{ marginTop: 4 }}>{sub.name}</span>}
                            </td>
                            <td>
                              {Object.entries(s.prices).map(([k, v]) => (
                                <div key={k} style={{ fontSize: '0.84rem' }}>{k}: <strong>{formatINR(v)}</strong></div>
                              ))}
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 8 }}>
                                <button
                                  type="button"
                                  className={`btn btn-sm ${isEditing ? 'btn-primary' : 'btn-outline'}`}
                                  style={isEditing ? { background: '#123b36' } : undefined}
                                  onClick={() => setEditingService(isEditing ? null : { ...s, prices: { ...s.prices } })}
                                >
                                  {isEditing ? 'Close' : 'Edit'}
                                </button>
                                <button type="button" className="btn btn-sm btn-danger" onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/services/${s.id}`, { method: 'DELETE' }), 'Service removed.')}>
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                          {isEditing && (
                            <tr style={{ background: '#f4f9f8' }}>
                              <td colSpan={4} style={{ padding: 16 }}>
                                <div style={{ border: '2px solid #123b36', borderRadius: 12, padding: 16, background: '#fff' }}>
                                  <h4 style={{ marginBottom: 12 }}>Edit Service: {editingService.name}</h4>
                                  <div className="grid-3" style={{ gap: 12 }}>
                                    <div className="form-group">
                                      <label>Service Name</label>
                                      <input className="input" value={editingService.name} onChange={(e) => setEditingService({ ...editingService, name: e.target.value })} />
                                    </div>
                                    <div className="form-group">
                                      <label>Category</label>
                                      <select
                                        className="select"
                                        value={editingService.categoryId}
                                        onChange={(e) => setEditingService({ ...editingService, categoryId: e.target.value, subCategoryId: '' })}
                                      >
                                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                                      </select>
                                    </div>
                                    <div className="form-group">
                                      <label>Sub-Category (optional)</label>
                                      <select
                                        className="select"
                                        value={editingService.subCategoryId || ''}
                                        onChange={(e) => setEditingService({ ...editingService, subCategoryId: e.target.value })}
                                      >
                                        <option value="">None</option>
                                        {(categories.find((c) => c.id === editingService.categoryId)?.subCategories || []).map((sc) => (
                                          <option key={sc.id} value={sc.id}>{sc.name}</option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>
                                  <div className="form-group">
                                    <label>Description</label>
                                    <input className="input" value={editingService.description} onChange={(e) => setEditingService({ ...editingService, description: e.target.value })} />
                                  </div>
                                  <div className="form-group">
                                    <label>Size Prices (₹)</label>
                                    <div className="grid-2" style={{ gap: 10 }}>
                                      {Object.entries(editingService.prices).map(([sizeKey, val]) => (
                                        <div key={sizeKey} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                          <span style={{ minWidth: 140, fontWeight: 600, fontSize: '0.88rem' }}>{sizeKey}</span>
                                          <input
                                            type="number"
                                            className="input"
                                            value={val}
                                            onChange={(e) => setEditingService({ ...editingService, prices: { ...editingService.prices, [sizeKey]: Number(e.target.value) } })}
                                          />
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  <div style={{ display: 'flex', gap: 10 }}>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-sm"
                                      style={{ background: '#123b36' }}
                                      onClick={() =>
                                        runAndReload(
                                          () => adminRequest(pin, `/api/admin/services/${editingService.id}`, {
                                            method: 'PUT',
                                            body: JSON.stringify(editingService),
                                          }),
                                          'Service & prices updated!'
                                        ).then(() => setEditingService(null))
                                      }
                                    >
                                      Save Service
                                    </button>
                                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingService(null)}>Cancel</button>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: SLOTS & BLOCKING */}
          {tab === 'slots' && (() => {
            const perMap = schedule.blockedSlots?.[PER_SERVICE_KEY] || {};
            const scoped = getEffectiveSchedule(schedule, scheduleScope);
            const isGlobalScope = scheduleScope === 'global';
            const selectedServiceObj = services.find((s) => s.id === scheduleScope);
            const scopeLabel = isGlobalScope
              ? 'Global Default (All Services)'
              : scheduleScope === DOCTOR_SERVICE_ID
                ? 'Doctor Consultation'
                : (selectedServiceObj?.name || scheduleScope);
            const hasCustomOverride = !isGlobalScope && Boolean(perMap[scheduleScope]);
            const scopedOwnBlockedDates = isGlobalScope
              ? (schedule.blockedDates || [])
              : (Array.isArray(perMap[scheduleScope]?.blockedDates) ? perMap[scheduleScope].blockedDates : []);
            const scopedOwnBlockedForDay = isGlobalScope
              ? (Array.isArray(schedule.blockedSlots?.[manageDate]) ? schedule.blockedSlots[manageDate] : [])
              : (Array.isArray(perMap[scheduleScope]?.blockedSlots?.[manageDate]) ? perMap[scheduleScope].blockedSlots[manageDate] : []);
            const isDayBlocked = scopedOwnBlockedDates.includes(manageDate);

            return (
              <div style={{ display: 'grid', gap: 18 }}>
                {/* Service / Booking Selector */}
                <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap' }}>
                  <div className="form-group" style={{ marginBottom: 0, flex: 1, minWidth: 240 }}>
                    <label>Manage Slots & Blocking For:</label>
                    <select
                      className="select"
                      value={scheduleScope}
                      onChange={(e) => setScheduleScope(e.target.value)}
                    >
                      <option value="global">Global Default (All Services & Bookings)</option>
                      <option value={DOCTOR_SERVICE_ID}>Doctor Consultation{perMap[DOCTOR_SERVICE_ID] ? ' ★ (Custom)' : ''}</option>
                      {categories.map((cat) => {
                        const catSrvs = services.filter((s) => s.categoryId === cat.id);
                        if (catSrvs.length === 0) return null;
                        return (
                          <optgroup key={cat.id} label={cat.name}>
                            {catSrvs.map((srv) => (
                              <option key={srv.id} value={srv.id}>
                                {srv.name}{perMap[srv.id] ? ' ★ (Custom)' : ''}
                              </option>
                            ))}
                          </optgroup>
                        );
                      })}
                    </select>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span className={`badge ${hasCustomOverride ? 'badge-teal' : 'badge-pending'}`}>
                      {isGlobalScope ? 'Global Schedule' : hasCustomOverride ? 'Custom Schedule Active' : 'Using Global Default'}
                    </span>
                    {hasCustomOverride && (
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => {
                          if (!window.confirm(`Reset "${scopeLabel}" back to the Global Default schedule?`)) return;
                          runAndReload(
                            () => adminRequest(pin, '/api/admin/schedule/reset-service', {
                              method: 'POST',
                              body: JSON.stringify({ serviceId: scheduleScope }),
                            }),
                            `"${scopeLabel}" reset to Global Default.`
                          );
                        }}
                      >
                        Reset to Global Default
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid-2" style={{ alignItems: 'start' }}>
                  <div className="card">
                    <h3 style={{ marginBottom: 8 }}>Time Slots — {scopeLabel}</h3>
                    <p className="muted" style={{ fontSize: '0.86rem', marginBottom: 14 }}>
                      {isGlobalScope
                        ? 'Default daily slots used by every service that does not have a custom schedule.'
                        : 'Adding or removing a slot here customizes only this service/booking.'}
                    </p>
                    <form
                      style={{ display: 'flex', gap: 8, marginBottom: 16 }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        runAndReload(
                          () => adminRequest(pin, '/api/admin/schedule/slots', {
                            method: 'POST',
                            body: JSON.stringify({ slot: newSlotLabel, serviceId: scheduleScope }),
                          }),
                          `Slot "${newSlotLabel}" added to ${scopeLabel}!`
                        ).then(() => setNewSlotLabel(''));
                      }}
                    >
                      <input className="input" placeholder="e.g. 07:00 PM" value={newSlotLabel} onChange={(e) => setNewSlotLabel(e.target.value)} />
                      <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>Add Slot</button>
                    </form>

                    <div style={{ display: 'grid', gap: 8 }}>
                      {(scoped.timeSlots || []).length === 0 ? (
                        <p className="muted" style={{ fontSize: '0.86rem' }}>No slots configured for {scopeLabel}.</p>
                      ) : (scoped.timeSlots || []).map((slot) => (
                        <div key={slot} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 12px', border: '1px solid var(--border)', borderRadius: 10 }}>
                          <strong>{slot}</strong>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() =>
                              runAndReload(
                                () => adminRequest(pin, '/api/admin/schedule/slots', {
                                  method: 'DELETE',
                                  body: JSON.stringify({ slot, serviceId: scheduleScope }),
                                }),
                                `Slot "${slot}" removed from ${scopeLabel}.`
                              )
                            }
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="card">
                    <h3 style={{ marginBottom: 8 }}>Block Days or Slots — {scopeLabel}</h3>
                    <p className="muted" style={{ fontSize: '0.86rem', marginBottom: 14 }}>
                      Select a date to block the entire day or toggle individual slots for <strong>{scopeLabel}</strong>.
                    </p>
                    <div className="form-group">
                      <label>Select Date</label>
                      <input type="date" className="input" value={manageDate} onChange={(e) => setManageDate(e.target.value)} />
                    </div>

                    <button
                      type="button"
                      className={`btn btn-sm ${isDayBlocked ? 'btn-primary' : 'btn-danger'}`}
                      style={{ marginBottom: 16 }}
                      onClick={() =>
                        runAndReload(
                          () => adminRequest(pin, '/api/admin/schedule/block-date', {
                            method: 'POST',
                            body: JSON.stringify({ date: manageDate, blocked: !isDayBlocked, serviceId: scheduleScope }),
                          }),
                          isDayBlocked ? `Unblocked ${manageDate} for ${scopeLabel}` : `Blocked ${manageDate} for ${scopeLabel}`
                        )
                      }
                    >
                      {isDayBlocked ? <Unlock size={15} /> : <Lock size={15} />}
                      {isDayBlocked ? `Unblock Day (${manageDate})` : `Block Entire Day (${manageDate})`}
                    </button>

                    <strong style={{ display: 'block', fontSize: '0.88rem', marginBottom: 8 }}>
                      Toggle Individual Slots on {manageDate}:
                    </strong>
                    <div className="slot-grid" style={{ marginBottom: 18 }}>
                      {(scoped.timeSlots || []).map((slot) => {
                        const isOwnBlocked = scopedOwnBlockedForDay.includes(slot);
                        const isInheritedBlocked = !isGlobalScope && !isOwnBlocked && (schedule.blockedSlots?.[manageDate] || []).includes(slot);
                        const isSlotBlocked = isOwnBlocked || isInheritedBlocked;
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`pill-btn ${isSlotBlocked ? '' : 'active'}`}
                            disabled={isInheritedBlocked}
                            title={isInheritedBlocked ? 'Blocked globally — unblock in Global Default' : ''}
                            style={isSlotBlocked ? { background: '#ffebee', color: 'var(--danger)', borderColor: 'rgba(198,40,40,0.3)' } : {}}
                            onClick={() =>
                              runAndReload(
                                () => adminRequest(pin, '/api/admin/schedule/block-slot', {
                                  method: 'POST',
                                  body: JSON.stringify({ date: manageDate, timeSlot: slot, blocked: !isOwnBlocked, serviceId: scheduleScope }),
                                }),
                                isOwnBlocked ? `Unblocked ${slot} on ${manageDate}` : `Blocked ${slot} on ${manageDate}`
                              )
                            }
                          >
                            {slot} {isInheritedBlocked ? '(Global Block)' : isOwnBlocked ? '(Blocked)' : '(Open)'}
                          </button>
                        );
                      })}
                    </div>

                    {scopedOwnBlockedDates.length > 0 && (
                      <div className="alert alert-info" style={{ marginBottom: 0 }}>
                        <strong>Blocked Dates ({scopeLabel}):</strong> {scopedOwnBlockedDates.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB: COUPONS */}
          {tab === 'coupons' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="card">
                <h3 style={{ marginBottom: 14 }}>{editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create New Coupon Code'}</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingCoupon) {
                      runAndReload(
                        () => adminRequest(pin, `/api/admin/coupons/${editingCoupon.id}`, {
                          method: 'PUT',
                          body: JSON.stringify(editingCoupon),
                        }),
                        `Coupon "${editingCoupon.code}" updated!`
                      ).then(() => setEditingCoupon(null));
                    } else {
                      runAndReload(
                        () => adminRequest(pin, '/api/admin/coupons', {
                          method: 'POST',
                          body: JSON.stringify(couponForm),
                        }),
                        `Coupon "${couponForm.code.toUpperCase()}" created!`
                      ).then(() => setCouponForm(emptyCouponForm));
                    }
                  }}
                >
                  {(() => {
                    const form = editingCoupon || couponForm;
                    const setField = (k, v) =>
                      editingCoupon
                        ? setEditingCoupon((prev) => ({ ...prev, [k]: v }))
                        : setCouponForm((prev) => ({ ...prev, [k]: v }));
                    return (
                      <div className="grid-3" style={{ gap: 12 }}>
                        <div className="form-group">
                          <label>Coupon Code *</label>
                          <input
                            className="input"
                            required
                            placeholder="e.g. WELCOME10"
                            value={form.code}
                            onChange={(e) => setField('code', e.target.value.toUpperCase().replace(/\s+/g, ''))}
                          />
                        </div>
                        <div className="form-group">
                          <label>Discount Type</label>
                          <select className="select" value={form.discountType} onChange={(e) => setField('discountType', e.target.value)}>
                            <option value="percent">Percentage (%)</option>
                            <option value="flat">Flat Amount (₹)</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Applies To</label>
                          <select className="select" value={form.appliesTo || 'both'} onChange={(e) => setField('appliesTo', e.target.value)}>
                            <option value="both">Both Shop & Services</option>
                            <option value="shop">Shop Products Only</option>
                            <option value="services">Services Only</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>{form.discountType === 'flat' ? 'Discount Amount (₹) *' : 'Discount Percent (%) *'}</label>
                          <input
                            type="number"
                            className="input"
                            required
                            min="1"
                            max={form.discountType === 'percent' ? 100 : undefined}
                            value={form.discountValue}
                            onChange={(e) => setField('discountValue', e.target.value)}
                            placeholder={form.discountType === 'flat' ? 'e.g. 150' : 'e.g. 10'}
                          />
                        </div>
                        <div className="form-group">
                          <label>Min Order Amount (₹)</label>
                          <input
                            type="number"
                            className="input"
                            min="0"
                            value={form.minOrderAmount}
                            onChange={(e) => setField('minOrderAmount', e.target.value)}
                            placeholder="0 for no minimum"
                          />
                        </div>
                        <div className="form-group">
                          <label>Max Discount Cap (₹, for %)</label>
                          <input
                            type="number"
                            className="input"
                            min="0"
                            value={form.maxDiscount}
                            onChange={(e) => setField('maxDiscount', e.target.value)}
                            placeholder="0 for no cap"
                          />
                        </div>
                        <div className="form-group">
                          <label>Expiry Date (optional)</label>
                          <input
                            type="date"
                            className="input"
                            value={form.expiryDate}
                            onChange={(e) => setField('expiryDate', e.target.value)}
                          />
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="toggle-pill" style={{ marginBottom: 0 }}>
                      <input
                        type="checkbox"
                        checked={(editingCoupon || couponForm).active !== false}
                        onChange={(e) =>
                          editingCoupon
                            ? setEditingCoupon((prev) => ({ ...prev, active: e.target.checked }))
                            : setCouponForm((prev) => ({ ...prev, active: e.target.checked }))
                        }
                      />
                      <span>{(editingCoupon || couponForm).active !== false ? 'Active: ON' : 'Active: OFF'}</span>
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                      <Plus size={15} /> {editingCoupon ? 'Save Coupon' : 'Create Coupon'}
                    </button>
                    {editingCoupon && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingCoupon(null)}>Cancel</button>
                    )}
                  </div>
                </form>
              </div>

              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Applies To</th>
                      <th>Discount</th>
                      <th>Min Order / Cap</th>
                      <th>Expiry & Usage</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coupons.length === 0 ? (
                      <tr><td colSpan={7} className="muted">No coupons created yet.</td></tr>
                    ) : coupons.map((c) => (
                      <tr key={c.id}>
                        <td><strong style={{ letterSpacing: '0.04em', color: '#123b36' }}>{c.code}</strong></td>
                        <td>
                          <span className={`badge ${c.appliesTo === 'services' ? 'badge-teal' : c.appliesTo === 'shop' ? 'badge-pending' : 'badge-completed'}`}>
                            {c.appliesTo === 'services' ? 'Services Only' : c.appliesTo === 'shop' ? 'Shop Only' : 'Shop & Services'}
                          </span>
                        </td>
                        <td>
                          {c.discountType === 'flat'
                            ? `${formatINR(c.discountValue)} off`
                            : `${c.discountValue}% off`}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.84rem' }}>Min: {c.minOrderAmount ? formatINR(c.minOrderAmount) : 'None'}</div>
                          {c.discountType === 'percent' && c.maxDiscount > 0 && (
                            <div className="muted" style={{ fontSize: '0.78rem' }}>Cap: {formatINR(c.maxDiscount)}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.84rem' }}>{c.expiryDate || 'No expiry'}</div>
                          <div className="muted" style={{ fontSize: '0.78rem' }}>Used {c.usageCount || 0} time(s)</div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`badge ${c.active !== false ? 'badge-completed' : 'badge-cancelled'}`}
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={() =>
                              runAndReload(
                                () => adminRequest(pin, `/api/admin/coupons/${c.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ active: c.active === false }),
                                }),
                                `Coupon "${c.code}" ${c.active === false ? 'activated' : 'disabled'}.`
                              )
                            }
                          >
                            {c.active !== false ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditingCoupon(c)}>Edit</button>
                            <button type="button" className="btn btn-sm btn-danger" onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/coupons/${c.id}`, { method: 'DELETE' }), `Coupon "${c.code}" deleted.`)}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: SPECIAL OFFERS */}
          {tab === 'offers' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="card">
                <h3 style={{ marginBottom: 14 }}>{editingOffer ? `Edit Offer: ${editingOffer.title}` : 'Create Special Offer'}</h3>
                <p className="muted" style={{ fontSize: '0.86rem', marginBottom: 14 }}>
                  Active offers automatically appear in the Special Offers section on the Home page.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (editingOffer) {
                      runAndReload(
                        () => adminRequest(pin, `/api/admin/offers/${editingOffer.id}`, {
                          method: 'PUT',
                          body: JSON.stringify(editingOffer),
                        }),
                        'Special offer updated!'
                      ).then(() => setEditingOffer(null));
                    } else {
                      runAndReload(
                        () => adminRequest(pin, '/api/admin/offers', {
                          method: 'POST',
                          body: JSON.stringify(offerForm),
                        }),
                        'Special offer published!'
                      ).then(() => setOfferForm(emptyOfferForm));
                    }
                  }}
                >
                  {(() => {
                    const form = editingOffer || offerForm;
                    const setField = (k, v) =>
                      editingOffer
                        ? setEditingOffer((prev) => ({ ...prev, [k]: v }))
                        : setOfferForm((prev) => ({ ...prev, [k]: v }));
                    return (
                      <div style={{ display: 'grid', gap: 14 }}>
                        <div className="grid-3" style={{ gap: 12 }}>
                          <div className="form-group">
                            <label>Offer Title *</label>
                            <input className="input" required placeholder="e.g. Weekend Grooming Fest" value={form.title} onChange={(e) => setField('title', e.target.value)} />
                          </div>
                          <div className="form-group">
                            <label>Special Discount Type</label>
                            <select className="select" value={form.discountType || 'percent'} onChange={(e) => setField('discountType', e.target.value)}>
                              <option value="percent">Percentage (%)</option>
                              <option value="flat">Flat Amount (₹)</option>
                            </select>
                          </div>
                          <div className="form-group">
                            <label>{form.discountType === 'flat' ? 'Product Discount (₹)' : 'Product Discount (%)'}</label>
                            <input
                              type="number"
                              className="input"
                              min="0"
                              max={form.discountType === 'flat' ? undefined : 100}
                              placeholder={form.discountType === 'flat' ? 'e.g. 150' : 'e.g. 20'}
                              value={form.discountValue ?? ''}
                              onChange={(e) => setField('discountValue', e.target.value)}
                            />
                          </div>
                          <div className="form-group">
                            <label>Display Label (optional)</label>
                            <input className="input" placeholder="e.g. 20% OFF / Flat ₹150 OFF" value={form.discountText} onChange={(e) => setField('discountText', e.target.value)} />
                          </div>
                          <div className="form-group">
                            <label>Badge</label>
                            <input className="input" placeholder="e.g. Limited Time, Hot Deal" value={form.badge} onChange={(e) => setField('badge', e.target.value)} />
                          </div>
                          <div className="form-group">
                            <label>Valid Until (optional)</label>
                            <input type="date" className="input" value={form.validUntil} onChange={(e) => setField('validUntil', e.target.value)} />
                          </div>
                          <div className="form-group">
                            <label>Link Coupon Code (optional)</label>
                            <input className="input" list="coupon-code-list" placeholder="e.g. WELCOME10" value={form.couponCode} onChange={(e) => setField('couponCode', e.target.value.toUpperCase())} />
                            <datalist id="coupon-code-list">
                              {coupons.map((c) => <option key={c.id} value={c.code} />)}
                            </datalist>
                          </div>
                          <div className="form-group">
                            <label>Button Redirect Page</label>
                            <select className="select" value={form.targetLink} onChange={(e) => setField('targetLink', e.target.value)}>
                              <option value="/shop">Shop Page</option>
                              <option value="/appointment">Services / Appointments</option>
                              <option value="/consultation">Doctor Consultation</option>
                            </select>
                          </div>
                          <div className="form-group">
                            <label>Short Description</label>
                            <input className="input" placeholder="Save on selected items this weekend." value={form.description} onChange={(e) => setField('description', e.target.value)} />
                          </div>
                        </div>

                        {/* Searchable Product Picker */}
                        <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, background: '#f8fcfc' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                            <strong style={{ fontSize: '0.9rem', color: '#123b36' }}>
                              Attach Products &amp; Apply Special Discount ({(form.productIds || []).length} selected)
                            </strong>
                            <input
                              className="input"
                              style={{ maxWidth: 260, padding: '6px 10px', fontSize: '0.84rem' }}
                              placeholder="Search products by name, SKU..."
                              value={offerProductSearch}
                              onChange={(e) => setOfferProductSearch(e.target.value)}
                            />
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                            {products
                              .filter((p) => {
                                const q = offerProductSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  p.name.toLowerCase().includes(q) ||
                                  (p.sku || '').toLowerCase().includes(q) ||
                                  (p.brand || '').toLowerCase().includes(q)
                                );
                              })
                              .map((p) => {
                                const selectedIds = Array.isArray(form.productIds) ? form.productIds : [];
                                const checked = selectedIds.includes(p.id);
                                const val = Number(form.discountValue) || 0;
                                const disc = form.discountType === 'flat'
                                  ? Math.min(p.price, val)
                                  : Math.min(p.price, Math.round((p.price * val) / 100));
                                const newPrice = Math.max(0, p.price - disc);
                                return (
                                  <label
                                    key={p.id}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 8,
                                      padding: '8px 10px',
                                      borderRadius: 10,
                                      border: `1.5px solid ${checked ? '#00796B' : 'var(--border)'}`,
                                      background: checked ? '#e6faf8' : '#ffffff',
                                      cursor: 'pointer',
                                      fontSize: '0.82rem',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {
                                        const next = checked
                                          ? selectedIds.filter((id) => id !== p.id)
                                          : [...selectedIds, p.id];
                                        setField('productIds', next);
                                      }}
                                    />
                                    <div style={{ minWidth: 0, flex: 1 }}>
                                      <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                        {p.name}
                                      </div>
                                      <div className="muted" style={{ fontSize: '0.75rem' }}>
                                        {val > 0 && checked ? (
                                          <>
                                            <strong style={{ color: '#00796B' }}>{formatINR(newPrice)}</strong>{' '}
                                            <span style={{ textDecoration: 'line-through' }}>{formatINR(p.price)}</span>
                                          </>
                                        ) : (
                                          <>{p.sku} • {formatINR(p.price)}</>
                                        )}
                                      </div>
                                    </div>
                                  </label>
                                );
                              })}
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <label className="toggle-pill" style={{ marginBottom: 0 }}>
                      <input
                        type="checkbox"
                        checked={(editingOffer || offerForm).active !== false}
                        onChange={(e) =>
                          editingOffer
                            ? setEditingOffer((prev) => ({ ...prev, active: e.target.checked }))
                            : setOfferForm((prev) => ({ ...prev, active: e.target.checked }))
                        }
                      />
                      <span>{(editingOffer || offerForm).active !== false ? 'Offer: ON' : 'Offer: OFF'}</span>
                    </label>
                    <button type="submit" className="btn btn-primary btn-sm" style={{ background: '#123b36' }}>
                      <Plus size={15} /> {editingOffer ? 'Save Offer' : 'Publish Offer'}
                    </button>
                    {editingOffer && (
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingOffer(null)}>Cancel</button>
                    )}
                  </div>
                </form>
              </div>

              {offers.length === 0 ? (
                <div className="card"><p className="muted">No special offers created yet.</p></div>
              ) : (
                <div className="grid-3" style={{ gap: 14 }}>
                  {offers.map((o) => (
                    <div key={o.id} className="card" style={{ gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span className="badge badge-teal">{o.badge || 'Special Offer'}</span>
                        <button
                          type="button"
                          className={`badge ${o.active !== false ? 'badge-completed' : 'badge-cancelled'}`}
                          style={{ border: 'none', cursor: 'pointer' }}
                          onClick={() =>
                            runAndReload(
                              () => adminRequest(pin, `/api/admin/offers/${o.id}`, {
                                method: 'PUT',
                                body: JSON.stringify({ active: o.active === false }),
                              }),
                              `Offer "${o.title}" ${o.active === false ? 'turned ON' : 'turned OFF'}.`
                            )
                          }
                        >
                          {o.active !== false ? 'ON' : 'OFF'}
                        </button>
                      </div>
                      <h4>{o.title}</h4>
                      {(o.discountText || Number(o.discountValue) > 0) && (
                        <strong style={{ color: '#00796B' }}>
                          {o.discountText || (o.discountType === 'flat' ? `₹${o.discountValue} OFF` : `${o.discountValue}% OFF`)}
                        </strong>
                      )}
                      {o.description && <p className="muted" style={{ fontSize: '0.86rem' }}>{o.description}</p>}
                      {Array.isArray(o.productIds) && o.productIds.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {o.productIds.map((pid) => {
                            const prod = products.find((p) => p.id === pid);
                            return prod ? (
                              <span key={pid} className="badge badge-confirmed">{prod.name}</span>
                            ) : null;
                          })}
                        </div>
                      )}
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {o.couponCode ? `Code: ${o.couponCode} • ` : ''}
                        Target: {o.targetLink || '/shop'}
                        {o.validUntil ? ` • Until: ${o.validUntil}` : ''}
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          onClick={() =>
                            setEditingOffer({
                              ...emptyOfferForm,
                              ...o,
                              productIds: Array.isArray(o.productIds) ? o.productIds : [],
                              discountType: o.discountType || 'percent',
                              discountValue: o.discountValue ?? '',
                            })
                          }
                        >
                          Edit
                        </button>
                        <button type="button" className="btn btn-sm btn-danger" onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/offers/${o.id}`, { method: 'DELETE' }), 'Offer deleted.')}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: SITE MEDIA & OFFER BANNER */}
          {tab === 'media' && (
            <div style={{ display: 'grid', gap: 22 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                  <div>
                    <h3>Homepage Offer / Advertising Banner</h3>
                    <p className="muted" style={{ fontSize: '0.88rem' }}>
                      Displays an image-only promotional banner on the Home page. Clicking it redirects customers straight to the linked product.
                    </p>
                  </div>
                  <label className="toggle-pill">
                    <input type="checkbox" checked={promoBannerForm.enabled} onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, enabled: e.target.checked }))} />
                    <span>{promoBannerForm.enabled ? 'Banner: ON' : 'Banner: OFF'}</span>
                  </label>
                </div>

                <div className="grid-2" style={{ gap: 14 }}>
                  <div className="form-group">
                    <label>Banner Image (Paste URL or Upload)</label>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input className="input" style={{ flex: 1, minWidth: 200 }} placeholder="https://example.com/offer-banner.jpg" value={promoBannerForm.image} onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, image: e.target.value }))} />
                      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                        Upload Banner
                        <input type="file" accept="image/*" hidden onChange={(e) => compressAndSet(e.target.files?.[0], 1200, (url) => setPromoBannerForm((prev) => ({ ...prev, image: url })))} />
                      </label>
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Redirect to Product When Clicked</label>
                    <select className="select" value={promoBannerForm.productId} onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, productId: e.target.value }))}>
                      <option value="">-- Select Product --</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} ({formatINR(p.price)})</option>
                      ))}
                    </select>
                  </div>
                </div>

                {promoBannerForm.image && (
                  <img src={promoBannerForm.image} alt="Promo banner preview" style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 14, border: '1px solid var(--border)', margin: '8px 0 16px' }} />
                )}

                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ background: '#123b36' }}
                  onClick={() =>
                    runAndReload(
                      () => adminRequest(pin, '/api/admin/settings/media', {
                        method: 'PUT',
                        body: JSON.stringify({ siteImages: siteImagesForm, promoBanner: promoBannerForm }),
                      }),
                      'Banner settings saved!'
                    )
                  }
                >
                  Save Banner & Site Images
                </button>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 8 }}>Website Images (Excluding Shop Products)</h3>
                <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 16 }}>
                  Update hero photos, category card images, and the doctor consultation photo without touching code.
                </p>

                <div className="grid-2" style={{ gap: 16 }}>
                  {[
                    { key: 'studioRoom', label: 'Hero Top-Left: Studio Room Photo', def: '/images/studio-room.jpg' },
                    { key: 'dogBath', label: 'Hero Top-Right: Dog Bath Photo', def: '/images/dog-bath.jpg' },
                    { key: 'vetPets', label: 'Hero Main Banner: Care & Pets Photo', def: '/images/vet-pets.jpg' },
                    { key: 'doctorPhoto', label: 'Consultation Page: Doctor Photo', def: '/images/vet-pets.jpg' },
                    { key: 'catBathing', label: 'Home Card: Bathing Category Image', def: '/images/dog-bath.jpg' },
                    { key: 'catNailsSanitary', label: 'Home Card: Nails & Sanitary Image', def: '/images/studio-room.jpg' },
                    { key: 'catGrooming', label: 'Home Card: Grooming Category Image', def: '/images/vet-pets.jpg' },
                  ].map((slot) => (
                    <div key={slot.key} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                      <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>{slot.label}</label>
                      {siteImagesForm[slot.key] && (
                        <img src={siteImagesForm[slot.key]} alt={slot.label} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 10, marginBottom: 10, border: '1px solid var(--border)' }} />
                      )}
                      <input className="input" style={{ marginBottom: 8 }} value={siteImagesForm[slot.key] || ''} onChange={(e) => setSiteImagesForm((prev) => ({ ...prev, [slot.key]: e.target.value }))} placeholder={slot.def} />
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                          Upload Photo
                          <input type="file" accept="image/*" hidden onChange={(e) => compressAndSet(e.target.files?.[0], 900, (url) => setSiteImagesForm((prev) => ({ ...prev, [slot.key]: url })))} />
                        </label>
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setSiteImagesForm((prev) => ({ ...prev, [slot.key]: slot.def }))}>
                          Reset Default
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ marginTop: 18 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ background: '#123b36' }}
                    onClick={() =>
                      runAndReload(
                        () => adminRequest(pin, '/api/admin/settings/media', {
                          method: 'PUT',
                          body: JSON.stringify({
                            siteImages: siteImagesForm,
                            promoBanner: promoBannerForm,
                            codMaxDistanceKm: Number(codMaxDistanceKm) || 30,
                          }),
                        }),
                        'All website images & banner saved!'
                      )
                    }
                  >
                    Save All Website Images & Banner
                  </button>
                </div>
              </div>

              <div className="card">
                <h3 style={{ marginBottom: 8 }}>Delivery & Payment Rules (COD / UPI on Delivery)</h3>
                <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 14 }}>
                  Customers beyond this distance from your Tirupati store can only pay via <strong>Online Payment (Cashfree)</strong> or choose <strong>Store Pickup</strong>.
                </p>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div className="form-group" style={{ marginBottom: 0, maxWidth: 240 }}>
                    <label>Max Distance for COD & UPI on Delivery (km)</label>
                    <input
                      type="number"
                      min="1"
                      max="500"
                      step="1"
                      className="input"
                      value={codMaxDistanceKm}
                      onChange={(e) => setCodMaxDistanceKm(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ background: '#123b36', height: 42 }}
                    onClick={() => {
                      const km = Number(codMaxDistanceKm);
                      if (!Number.isFinite(km) || km < 1 || km > 500) {
                        setError('Please enter a valid distance between 1 and 500 km.');
                        return;
                      }
                      runAndReload(
                        () => adminRequest(pin, '/api/admin/settings/media', {
                          method: 'PUT',
                          body: JSON.stringify({ codMaxDistanceKm: km }),
                        }),
                        `COD & UPI on Delivery limit updated to ${km} km!`
                      );
                    }}
                  >
                    Save COD Radius
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: CUSTOMER MESSAGES */}
          {tab === 'messages' && (
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Contact Form Inquiries ({messages.length})</h3>
              {messages.length === 0 ? (
                <p className="muted">No customer messages yet. Messages sent from the Contact page will appear here.</p>
              ) : (
                <div style={{ display: 'grid', gap: 12 }}>
                  {messages.map((m) => (
                    <div key={m.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                        <strong>{m.name}</strong>
                        <span className="muted" style={{ fontSize: '0.8rem' }}>{new Date(m.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.85rem', marginBottom: 6 }}>
                        {m.phone && <a href={`tel:${m.phone.replace(/\s+/g, '')}`} style={{ color: 'var(--brand)', fontWeight: 600 }}>{m.phone}</a>}
                        {m.phone && m.email ? ' • ' : ''}
                        {m.email && <span>{m.email}</span>}
                      </div>
                      <p style={{ fontSize: '0.94rem' }}>{m.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
