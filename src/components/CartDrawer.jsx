import "../styles/cart.css";
import { useState, useEffect } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2, PawPrint } from 'lucide-react';
import { createOrder, validateCoupon, formatINR } from '../api.js';

export default function CartDrawer({
  open,
  onClose,
  cart,
  user,
  authToken,
  onUpdateQty,
  onRemove,
  onClear,
  onOrderSuccess,
  onRequireAuth,
}) {
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    email: '',
    address: '',
    paymentMethod: 'Cash on Delivery',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrder, setPlacedOrder] = useState(null);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        customerName: prev.customerName || user.name || '',
        phone: prev.phone || user.phone || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  if (!open) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount || 0) : 0;
  const total = Math.max(0, subtotal - discountAmount);

  async function handleApplyCoupon() {
    setCouponError('');
    if (!couponInput.trim()) {
      setCouponError('Enter a coupon code.');
      return;
    }
    setApplyingCoupon(true);
    try {
      const res = await validateCoupon(couponInput.trim(), subtotal);
      setAppliedCoupon(res);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
    } finally {
      setApplyingCoupon(false);
    }
  }

  async function handleCheckout(e) {
    e.preventDefault();
    setError('');
    // Pop up Login / Sign Up modal ONLY when clicking Place Order / Checkout
    if (!authToken || !user) {
      if (onRequireAuth) {
        onRequireAuth({
          title: 'Log In to Complete Checkout',
          subtitle: 'Please log in or sign up to place your order.',
        });
      }
      return;
    }
    setSubmitting(true);
    try {
      const order = await createOrder(
        {
          ...form,
          couponCode: appliedCoupon?.coupon?.code || '',
          items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
        },
        authToken
      );
      setPlacedOrder(order);
      setAppliedCoupon(null);
      setCouponInput('');
      onClear();
      onOrderSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    setPlacedOrder(null);
    setError('');
    setCouponError('');
    onClose();
  }

  return (
    <div className="drawer-backdrop" onClick={handleClose}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h3>Your Shopping Cart</h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={handleClose}>
            <X size={18} />
          </button>
        </div>

        {placedOrder ? (
          <div className="alert alert-success" style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <CheckCircle2 size={20} />
              <strong>Order Confirmed!</strong>
            </div>
            <p>Order ID: <strong>{placedOrder.id}</strong></p>
            <p>Total: <strong>{formatINR(placedOrder.total)}</strong></p>
            <p style={{ marginTop: 8 }}>Thank you, {placedOrder.customerName}! We will process your order shortly.</p>
          </div>
        ) : cart.length === 0 ? (
          <p className="muted" style={{ marginTop: 24 }}>Your cart is empty. Add products from the Shop page!</p>
        ) : (
          <>
            <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
              {cart.map((item) => (
                <div
                  key={item.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <div className="cart-thumb">
                      {item.image ? <img src={item.image} alt={item.name} /> : <PawPrint size={18} color="#00796B" />}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', fontSize: '0.9rem' }}>{item.name}</strong>
                      <span className="muted" style={{ fontSize: '0.82rem' }}>
                        {formatINR(item.price)} × {item.qty}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => onUpdateQty(item.id, item.qty - 1)}
                    >
                      <Minus size={14} />
                    </button>
                    <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 700 }}>{item.qty}</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => onUpdateQty(item.id, item.qty + 1)}
                      disabled={item.qty >= item.stock}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => onRemove(item.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: '0.84rem', fontWeight: 700, marginBottom: 6 }}>
                Have a Coupon Code?
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input"
                  placeholder="Enter code (e.g. WELCOME10)"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  disabled={Boolean(appliedCoupon)}
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setAppliedCoupon(null);
                      setCouponInput('');
                      setCouponError('');
                    }}
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleApplyCoupon}
                    disabled={applyingCoupon}
                  >
                    {applyingCoupon ? '...' : 'Apply'}
                  </button>
                )}
              </div>
              {couponError && <div style={{ color: 'var(--danger)', fontSize: '0.8rem', marginTop: 6 }}>{couponError}</div>}
              {appliedCoupon && (
                <div style={{ color: 'var(--brand)', fontSize: '0.82rem', fontWeight: 700, marginTop: 6 }}>
                  Coupon "{appliedCoupon.coupon.code}" applied — you save {formatINR(discountAmount)}!
                </div>
              )}
            </div>

            <div
              style={{
                background: 'var(--brand-light)',
                padding: 14,
                borderRadius: 12,
                display: 'grid',
                gap: 6,
                marginBottom: 18,
              }}
            >
              {discountAmount > 0 && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                    <span>Subtotal</span>
                    <span>{formatINR(subtotal)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--brand)', fontWeight: 700 }}>
                    <span>Discount ({appliedCoupon?.coupon?.code})</span>
                    <span>- {formatINR(discountAmount)}</span>
                  </div>
                </>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Total Amount</strong>
                <span className="price-tag">{formatINR(total)}</span>
              </div>
            </div>

            {error && <div className="alert alert-error">{error}</div>}

            <form onSubmit={handleCheckout}>
              <h4 style={{ marginBottom: 12 }}>Delivery Details</h4>
              <div className="form-group">
                <label>Full Name *</label>
                <input
                  className="input"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="Your name"
                />
              </div>
              <div className="form-group">
                <label>Phone Number *</label>
                <input
                  className="input"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 86392 15804"
                />
              </div>
              <div className="form-group">
                <label>Delivery Address *</label>
                <textarea
                  className="textarea"
                  rows={2}
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="House no, street, landmark, city"
                />
              </div>
              <div className="form-group">
                <label>Payment Method</label>
                <select
                  className="select"
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  <option>Cash on Delivery</option>
                  <option>UPI on Delivery</option>
                  <option>Store Pickup</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                {submitting ? 'Placing Order...' : `Checkout & Place Order (${formatINR(total)})`}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
