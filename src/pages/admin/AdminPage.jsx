import "./admin.css";
import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck, LogOut, Calendar, ShoppingBag, Package,
  Store, Scissors, Clock, Plus, Trash2, Lock, Unlock, ArrowLeft, Image as ImageIcon
} from 'lucide-react';
import { adminRequest, formatINR } from '../../api.js';

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function AdminPage({ onStorefrontRefresh }) {
  const [pin, setPin] = useState(() => sessionStorage.getItem('at_admin_pin') || '');
  const [pinInput, setPinInput] = useState('');
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState('bookings');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Inventory form
  const [newProd, setNewProd] = useState({ name: '', sku: '', category: 'Nutrition', price: '', stock: '', image: '', description: '', badge: '' });
  const [editingProd, setEditingProd] = useState(null);

  function handleImageUpload(file, isEditing) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const max = 480;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (isEditing) setEditingProd((prev) => ({ ...prev, image: dataUrl }));
        else setNewProd((prev) => ({ ...prev, image: dataUrl }));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  // Offline POS form
  const [posItems, setPosItems] = useState([{ productId: '', qty: 1 }]);
  const [posCustomer, setPosCustomer] = useState({ customerName: 'Walk-in Customer', phone: '', paymentMethod: 'Store Cash' });

  // Services & Pricing editing
  const [editingService, setEditingService] = useState(null);
  const [newCategory, setNewCategory] = useState({ name: '', description: '' });
  const [newService, setNewService] = useState({
    categoryId: 'bathing',
    name: '',
    description: '',
    pricingType: 'sized',
    pricesText: 'Small: 500, Medium: 700, Large: 900',
  });

  // Slots & Blocking
  const [newSlotLabel, setNewSlotLabel] = useState('');
  const [manageDate, setManageDate] = useState(todayISO());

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

  if (!authed) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--brand-light)', display: 'grid', placeItems: 'center', padding: 20 }}>
        <div className="card" style={{ width: 'min(420px, 100%)', padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div className="card-icon" style={{ marginBottom: 0 }}><ShieldCheck size={22} /></div>
            <div>
              <h2>AlphaTails Admin</h2>
              <span className="muted" style={{ fontSize: '0.85rem' }}>Store, Booking & Slot Management</span>
            </div>
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label>Admin PIN (default: 1234)</label>
              <input
                type="password"
                className="input"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter admin PIN"
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Sign In to Admin Panel
            </button>
          </form>
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <Link to="/" className="muted" style={{ fontSize: '0.88rem' }}>← Back to AlphaTails Storefront</Link>
          </div>
        </div>
      </div>
    );
  }

  const products = data?.products || [];
  const bookings = data?.bookings || [];
  const orders = data?.orders || [];
  const categories = data?.categories || [];
  const services = data?.services || [];
  const schedule = data?.schedule || { timeSlots: [], blockedDates: [], blockedSlots: {} };

  const totalRevenue = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <div style={{ minHeight: '100vh', background: '#f7fbfc' }}>
      {/* Admin Topbar */}
      <header className="site-header">
        <div className="container header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ShieldCheck size={22} />
            <strong style={{ fontSize: '1.15rem' }}>AlphaTails Admin Panel</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/" className="btn btn-sm btn-outline" style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }}>
              <ArrowLeft size={15} /> Storefront
            </Link>
            <button type="button" className="btn btn-sm btn-outline" onClick={handleLogout} style={{ background: '#fff', color: 'var(--brand)' }}>
              <LogOut size={15} /> Logout
            </button>
          </div>
        </div>
      </header>

      <div className="container" style={{ padding: '28px 20px 64px' }}>
        {/* Summary Stats */}
        <div className="grid-3" style={{ marginBottom: 24 }}>
          <div className="card">
            <span className="muted" style={{ fontSize: '0.85rem' }}>Active Bookings</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--brand)' }}>
              {bookings.filter((b) => b.status !== 'cancelled').length}
            </strong>
          </div>
          <div className="card">
            <span className="muted" style={{ fontSize: '0.85rem' }}>Total Orders (Online + Offline)</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--brand)' }}>{orders.length}</strong>
          </div>
          <div className="card">
            <span className="muted" style={{ fontSize: '0.85rem' }}>Store Revenue</span>
            <strong style={{ fontSize: '1.6rem', color: 'var(--brand)' }}>{formatINR(totalRevenue)}</strong>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="tabs">
          <button type="button" className={`tab-btn ${tab === 'bookings' ? 'active' : ''}`} onClick={() => setTab('bookings')}>
            <Calendar size={15} style={{ marginRight: 6 }} /> Bookings ({bookings.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            <ShoppingBag size={15} style={{ marginRight: 6 }} /> Orders ({orders.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')}>
            <Package size={15} style={{ marginRight: 6 }} /> Inventory ({products.length})
          </button>
          <button type="button" className={`tab-btn ${tab === 'pos' ? 'active' : ''}`} onClick={() => setTab('pos')}>
            <Store size={15} style={{ marginRight: 6 }} /> Offline Store Sales
          </button>
          <button type="button" className={`tab-btn ${tab === 'services' ? 'active' : ''}`} onClick={() => setTab('services')}>
            <Scissors size={15} style={{ marginRight: 6 }} /> Services & Prices
          </button>
          <button type="button" className={`tab-btn ${tab === 'slots' ? 'active' : ''}`} onClick={() => setTab('slots')}>
            <Clock size={15} style={{ marginRight: 6 }} /> Slots & Blocking
          </button>
          <button type="button" className={`tab-btn ${tab === 'media' ? 'active' : ''}`} onClick={() => setTab('media')}>
            <ImageIcon size={15} style={{ marginRight: 6 }} /> Site Media & Banner
          </button>
        </div>

        {notice && <div className="alert alert-success">{notice}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {/* TAB 1: BOOKINGS */}
        {tab === 'bookings' && (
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
                {bookings.length === 0 ? (
                  <tr><td colSpan={5} className="muted">No bookings yet.</td></tr>
                ) : bookings.map((b) => (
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
        )}

        {/* TAB 2: ORDERS */}
        {tab === 'orders' && (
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
                {orders.length === 0 ? (
                  <tr><td colSpan={5} className="muted">No orders recorded yet.</td></tr>
                ) : orders.map((o) => (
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
                    <td><strong>{formatINR(o.total)}</strong></td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 140 }}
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
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled (Restock)</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: INVENTORY */}
        {tab === 'inventory' && (
          <div style={{ display: 'grid', gap: 22 }}>
            <div className="card">
              <h3 style={{ marginBottom: 14 }}>{editingProd ? `Edit Product: ${editingProd.name}` : 'Add New Product'}</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (editingProd) {
                    runAndReload(
                      () => adminRequest(pin, `/api/admin/products/${editingProd.id}`, {
                        method: 'PUT',
                        body: JSON.stringify(editingProd),
                      }),
                      'Product updated!'
                    ).then(() => setEditingProd(null));
                  } else {
                    runAndReload(
                      () => adminRequest(pin, '/api/admin/products', {
                        method: 'POST',
                        body: JSON.stringify(newProd),
                      }),
                      'Product added to inventory!'
                    ).then(() => setNewProd({ name: '', sku: '', category: 'Nutrition', price: '', stock: '', image: '', description: '', badge: '' }));
                  }
                }}
              >
                <div className="grid-3" style={{ gap: 12 }}>
                  <div className="form-group">
                    <label>Product Name *</label>
                    <input
                      className="input"
                      required
                      value={editingProd ? editingProd.name : newProd.name}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, name: e.target.value })
                        : setNewProd({ ...newProd, name: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Category</label>
                    <input
                      className="input"
                      value={editingProd ? editingProd.category : newProd.category}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, category: e.target.value })
                        : setNewProd({ ...newProd, category: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>SKU</label>
                    <input
                      className="input"
                      value={editingProd ? editingProd.sku : newProd.sku}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, sku: e.target.value })
                        : setNewProd({ ...newProd, sku: e.target.value })}
                      placeholder="Auto if empty"
                    />
                  </div>
                  <div className="form-group">
                    <label>Price (₹) *</label>
                    <input
                      type="number"
                      className="input"
                      required
                      min="0"
                      value={editingProd ? editingProd.price : newProd.price}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, price: e.target.value })
                        : setNewProd({ ...newProd, price: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Stock Qty *</label>
                    <input
                      type="number"
                      className="input"
                      required
                      min="0"
                      value={editingProd ? editingProd.stock : newProd.stock}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, stock: e.target.value })
                        : setNewProd({ ...newProd, stock: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Description</label>
                    <input
                      className="input"
                      value={editingProd ? editingProd.description : newProd.description}
                      onChange={(e) => editingProd
                        ? setEditingProd({ ...editingProd, description: e.target.value })
                        : setNewProd({ ...newProd, description: e.target.value })}
                    />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>Product Image (Paste URL or Upload Photo)</label>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <input
                        className="input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="https://example.com/product.jpg (or upload below)"
                        value={editingProd ? (editingProd.image || '') : newProd.image}
                        onChange={(e) => editingProd
                          ? setEditingProd({ ...editingProd, image: e.target.value })
                          : setNewProd({ ...newProd, image: e.target.value })}
                      />
                      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                        Upload Image
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => handleImageUpload(e.target.files?.[0], Boolean(editingProd))}
                        />
                      </label>
                      {(editingProd ? editingProd.image : newProd.image) && (
                        <img
                          src={editingProd ? editingProd.image : newProd.image}
                          alt="Preview"
                          style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }}
                        />
                      )}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={15} /> {editingProd ? 'Save Changes' : 'Add Product'}
                  </button>
                  {editingProd && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingProd(null)}>
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>SKU & Name</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {p.image && (
                            <img
                              src={p.image}
                              alt={p.name}
                              style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }}
                            />
                          )}
                          <div>
                            <strong>{p.name}</strong>
                            <div className="muted" style={{ fontSize: '0.78rem' }}>{p.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td>{p.category}</td>
                      <td><strong>{formatINR(p.price)}</strong></td>
                      <td>
                        <span className={`badge ${p.stock <= 5 ? 'badge-pending' : 'badge-completed'}`}>
                          {p.stock} units
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditingProd(p)}>
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/products/${p.id}`, { method: 'DELETE' }), 'Product deleted.')}
                          >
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

        {/* TAB 4: OFFLINE STORE POS */}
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
                  <input
                    className="input"
                    value={posCustomer.customerName}
                    onChange={(e) => setPosCustomer({ ...posCustomer, customerName: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Phone (optional)</label>
                  <input
                    className="input"
                    value={posCustomer.phone}
                    onChange={(e) => setPosCustomer({ ...posCustomer, phone: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Payment Method</label>
                  <select
                    className="select"
                    value={posCustomer.paymentMethod}
                    onChange={(e) => setPosCustomer({ ...posCustomer, paymentMethod: e.target.value })}
                  >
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
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setPosItems(posItems.filter((_, i) => i !== idx))}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}

              <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setPosItems([...posItems, { productId: '', qty: 1 }])}
                >
                  <Plus size={15} /> Add Another Item
                </button>
                <button type="submit" className="btn btn-primary btn-sm">
                  Record Offline Sale
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 5: SERVICES & PRICES */}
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
                  ).then(() => setNewCategory({ name: '', description: '' }));
                }}
                style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}
              >
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 180 }}
                  required
                  placeholder="New category name (e.g. Spa & Massage)"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                />
                <input
                  className="input"
                  style={{ flex: 1.4, minWidth: 200 }}
                  placeholder="Short description (optional)"
                  value={newCategory.description}
                  onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> Add Category
                </button>
              </form>

              <div className="grid-3" style={{ gap: 12 }}>
                {categories.map((c) => (
                  <div key={c.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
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
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>Blur input to auto-save</span>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        title="Delete category"
                        onClick={() =>
                          runAndReload(
                            () => adminRequest(pin, `/api/admin/categories/${c.id}`, { method: 'DELETE' }),
                            `Category "${c.name}" deleted.`
                          )
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {editingService && (
              <div className="card" style={{ borderColor: 'var(--brand)', borderWidth: 2 }}>
                <h3 style={{ marginBottom: 12 }}>Edit Service: {editingService.name}</h3>
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-group">
                    <label>Service Name</label>
                    <input
                      className="input"
                      value={editingService.name}
                      onChange={(e) => setEditingService({ ...editingService, name: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Category</label>
                    <select
                      className="select"
                      value={editingService.categoryId}
                      onChange={(e) => setEditingService({ ...editingService, categoryId: e.target.value })}
                    >
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>Description</label>
                  <input
                    className="input"
                    value={editingService.description}
                    onChange={(e) => setEditingService({ ...editingService, description: e.target.value })}
                  />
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
                          onChange={(e) =>
                            setEditingService({
                              ...editingService,
                              prices: { ...editingService.prices, [sizeKey]: Number(e.target.value) },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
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
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingService(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="card">
              <h3 style={{ marginBottom: 12 }}>Add New Service</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const prices = {};
                  for (const pair of newService.pricesText.split(',')) {
                    const [k, v] = pair.split(':');
                    if (k && v && !Number.isNaN(Number(v.trim()))) {
                      prices[k.trim()] = Number(v.trim());
                    }
                  }
                  runAndReload(
                    () => adminRequest(pin, '/api/admin/services', {
                      method: 'POST',
                      body: JSON.stringify({
                        categoryId: newService.categoryId,
                        name: newService.name,
                        description: newService.description,
                        prices,
                      }),
                    }),
                    'New service added!'
                  ).then(() => setNewService({ ...newService, name: '', description: '' }));
                }}
              >
                <div className="grid-2" style={{ gap: 12 }}>
                  <div className="form-group">
                    <label>Category</label>
                    <select
                      className="select"
                      value={newService.categoryId}
                      onChange={(e) => setNewService({ ...newService, categoryId: e.target.value })}
                    >
                      {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Service Name *</label>
                    <input
                      className="input"
                      required
                      value={newService.name}
                      onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Prices Format (Size: Amount, ...)</label>
                  <input
                    className="input"
                    value={newService.pricesText}
                    onChange={(e) => setNewService({ ...newService, pricesText: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> Add Service
                </button>
              </form>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Service Name</th>
                    <th>Category</th>
                    <th>Pricing</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <strong>{s.name}</strong>
                        <div className="muted" style={{ fontSize: '0.8rem' }}>{s.description}</div>
                      </td>
                      <td>{categories.find((c) => c.id === s.categoryId)?.name || s.categoryId}</td>
                      <td>
                        {Object.entries(s.prices).map(([k, v]) => (
                          <div key={k} style={{ fontSize: '0.84rem' }}>{k}: <strong>{formatINR(v)}</strong></div>
                        ))}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className="btn btn-sm btn-outline" onClick={() => setEditingService(s)}>
                            Edit Name & Prices
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => runAndReload(() => adminRequest(pin, `/api/admin/services/${s.id}`, { method: 'DELETE' }), 'Service removed.')}
                          >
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

        {/* TAB 6: SLOTS & AVAILABILITY */}
        {tab === 'slots' && (
          <div className="grid-2" style={{ alignItems: 'start' }}>
            {/* Manage Master Time Slots */}
            <div className="card">
              <h3 style={{ marginBottom: 10 }}>Grooming Time Slots</h3>
              <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 14 }}>
                Add or remove daily grooming time slots shown on the Appointment page.
              </p>
              <form
                style={{ display: 'flex', gap: 8, marginBottom: 16 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  runAndReload(
                    () => adminRequest(pin, '/api/admin/schedule/slots', {
                      method: 'POST',
                      body: JSON.stringify({ slot: newSlotLabel }),
                    }),
                    `Slot "${newSlotLabel}" added!`
                  ).then(() => setNewSlotLabel(''));
                }}
              >
                <input
                  className="input"
                  placeholder="e.g. 07:00 PM"
                  value={newSlotLabel}
                  onChange={(e) => setNewSlotLabel(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">Add Slot</button>
              </form>

              <div style={{ display: 'grid', gap: 8 }}>
                {schedule.timeSlots.map((slot) => (
                  <div
                    key={slot}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                    }}
                  >
                    <strong>{slot}</strong>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() =>
                        runAndReload(
                          () => adminRequest(pin, '/api/admin/schedule/slots', {
                            method: 'DELETE',
                            body: JSON.stringify({ slot }),
                          }),
                          `Slot "${slot}" removed.`
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Block Entire Days or Specific Slots */}
            <div className="card">
              <h3 style={{ marginBottom: 10 }}>Block Days or Specific Slots</h3>
              <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 14 }}>
                Select a date to block the entire day or toggle individual slots when unavailable.
              </p>

              <div className="form-group">
                <label>Select Date</label>
                <input
                  type="date"
                  className="input"
                  value={manageDate}
                  onChange={(e) => setManageDate(e.target.value)}
                />
              </div>

              {(() => {
                const isDayBlocked = schedule.blockedDates.includes(manageDate);
                const blockedForDay = schedule.blockedSlots[manageDate] || [];
                return (
                  <>
                    <button
                      type="button"
                      className={`btn btn-sm ${isDayBlocked ? 'btn-primary' : 'btn-danger'}`}
                      style={{ marginBottom: 16 }}
                      onClick={() =>
                        runAndReload(
                          () => adminRequest(pin, '/api/admin/schedule/block-date', {
                            method: 'POST',
                            body: JSON.stringify({ date: manageDate, blocked: !isDayBlocked }),
                          }),
                          isDayBlocked ? `Unblocked ${manageDate}` : `Blocked entire day ${manageDate}`
                        )
                      }
                    >
                      {isDayBlocked ? <Unlock size={15} /> : <Lock size={15} />}
                      {isDayBlocked ? `Unblock Entire Day (${manageDate})` : `Block Entire Day (${manageDate})`}
                    </button>

                    <strong style={{ display: 'block', fontSize: '0.88rem', marginBottom: 8 }}>
                      Toggle Individual Slots on {manageDate}:
                    </strong>
                    <div className="slot-grid" style={{ marginBottom: 18 }}>
                      {schedule.timeSlots.map((slot) => {
                        const isSlotBlocked = blockedForDay.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            className={`pill-btn ${isSlotBlocked ? '' : 'active'}`}
                            style={isSlotBlocked ? { background: '#ffebee', color: 'var(--danger)', borderColor: 'rgba(198,40,40,0.3)' } : {}}
                            onClick={() =>
                              runAndReload(
                                () => adminRequest(pin, '/api/admin/schedule/block-slot', {
                                  method: 'POST',
                                  body: JSON.stringify({ date: manageDate, timeSlot: slot, blocked: !isSlotBlocked }),
                                }),
                                isSlotBlocked ? `Unblocked ${slot} on ${manageDate}` : `Blocked ${slot} on ${manageDate}`
                              )
                            }
                          >
                            {slot} {isSlotBlocked ? '(Blocked)' : '(Open)'}
                          </button>
                        );
                      })}
                    </div>

                    {schedule.blockedDates.length > 0 && (
                      <div className="alert alert-info" style={{ marginBottom: 0 }}>
                        <strong>Blocked Dates:</strong> {schedule.blockedDates.join(', ')}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 7: SITE MEDIA & OFFER BANNER */}
        {tab === 'media' && (
          <div style={{ display: 'grid', gap: 22 }}>
            {/* Offer / Advertising Banner */}
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <h3>Homepage Offer / Advertising Banner</h3>
                  <p className="muted" style={{ fontSize: '0.88rem' }}>
                    Displays an image-only promotional banner on the Home page. Clicking it redirects customers straight to the linked product.
                  </p>
                </div>
                <label className="toggle-pill">
                  <input
                    type="checkbox"
                    checked={promoBannerForm.enabled}
                    onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, enabled: e.target.checked }))}
                  />
                  <span>{promoBannerForm.enabled ? 'Banner: ON' : 'Banner: OFF'}</span>
                </label>
              </div>

              <div className="grid-2" style={{ gap: 14 }}>
                <div className="form-group">
                  <label>Banner Image (Paste URL or Upload)</label>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      className="input"
                      style={{ flex: 1, minWidth: 200 }}
                      placeholder="https://example.com/offer-banner.jpg"
                      value={promoBannerForm.image}
                      onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, image: e.target.value }))}
                    />
                    <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                      Upload Banner
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(e) =>
                          compressAndSet(e.target.files?.[0], 1200, (url) =>
                            setPromoBannerForm((prev) => ({ ...prev, image: url }))
                          )
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="form-group">
                  <label>Redirect to Product When Clicked</label>
                  <select
                    className="select"
                    value={promoBannerForm.productId}
                    onChange={(e) => setPromoBannerForm((prev) => ({ ...prev, productId: e.target.value }))}
                  >
                    <option value="">-- Select Product --</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatINR(p.price)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {promoBannerForm.image && (
                <div style={{ margin: '8px 0 16px' }}>
                  <span className="muted" style={{ display: 'block', fontSize: '0.82rem', marginBottom: 6 }}>
                    Live Banner Preview (image only, no text overlay):
                  </span>
                  <img
                    src={promoBannerForm.image}
                    alt="Promo banner preview"
                    style={{ width: '100%', maxHeight: 260, objectFit: 'cover', borderRadius: 14, border: '1px solid var(--border)' }}
                  />
                </div>
              )}

              <div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    runAndReload(
                      () =>
                        adminRequest(pin, '/api/admin/settings/media', {
                          method: 'PUT',
                          body: JSON.stringify({
                            siteImages: siteImagesForm,
                            promoBanner: promoBannerForm,
                          }),
                        }),
                      'Banner settings saved!'
                    )
                  }
                >
                  Save Banner & Site Images
                </button>
              </div>
            </div>

            {/* Site-Wide Non-Shop Images */}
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
                    <label style={{ display: 'block', fontWeight: 700, fontSize: '0.88rem', marginBottom: 8 }}>
                      {slot.label}
                    </label>
                    {siteImagesForm[slot.key] && (
                      <img
                        src={siteImagesForm[slot.key]}
                        alt={slot.label}
                        style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 10, marginBottom: 10, border: '1px solid var(--border)' }}
                      />
                    )}
                    <input
                      className="input"
                      style={{ marginBottom: 8 }}
                      value={siteImagesForm[slot.key] || ''}
                      onChange={(e) =>
                        setSiteImagesForm((prev) => ({ ...prev, [slot.key]: e.target.value }))
                      }
                      placeholder={slot.def}
                    />
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', marginBottom: 0 }}>
                        Upload Photo
                        <input
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) =>
                            compressAndSet(e.target.files?.[0], 900, (url) =>
                              setSiteImagesForm((prev) => ({ ...prev, [slot.key]: url }))
                            )
                          }
                        />
                      </label>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() =>
                          setSiteImagesForm((prev) => ({ ...prev, [slot.key]: slot.def }))
                        }
                      >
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
                  onClick={() =>
                    runAndReload(
                      () =>
                        adminRequest(pin, '/api/admin/settings/media', {
                          method: 'PUT',
                          body: JSON.stringify({
                            siteImages: siteImagesForm,
                            promoBanner: promoBannerForm,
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
          </div>
        )}
      </div>
    </div>
  );
}
