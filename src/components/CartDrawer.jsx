import "../styles/cart.css";
import { useState, useEffect } from 'react';
import { X, Plus, Minus, Trash2, CheckCircle2, PawPrint } from 'lucide-react';
import { createOrder, validateCoupon, createCashfreeOrder, verifyCashfreePayment, formatINR } from '../api.js';
import { calculateDeliveryFee } from '../../shared/deliveryPricing.js';

function loadCashfreeSdk() {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
      resolve(window.Cashfree);
      return;
    }
    const existing = document.querySelector('script[data-cashfree-sdk="v3"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Cashfree));
      existing.addEventListener('error', () => reject(new Error('Failed to load Cashfree SDK.')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.dataset.cashfreeSdk = 'v3';
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error('Failed to load Cashfree checkout. Please check your internet connection.'));
    document.body.appendChild(script);
  });
}
import AddressAutocomplete from './AddressAutocomplete.jsx';

export default function CartDrawer({
  open,
  onClose,
  cart,
  user,
  authToken,
  codMaxDistanceKm = 30,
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
  const [deliveryCoords, setDeliveryCoords] = useState(null);
  const [cashfreeSession, setCashfreeSession] = useState(null);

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

  const deliveryInfo = calculateDeliveryFee({
    coords: deliveryCoords,
    paymentMethod: form.paymentMethod,
    items: cart,
  });
  const maxCodKm = Number.isFinite(Number(codMaxDistanceKm)) && Number(codMaxDistanceKm) > 0
    ? Number(codMaxDistanceKm)
    : 30;
  const isBeyondCodLimit = deliveryInfo.ready
    && form.paymentMethod !== 'Store Pickup'
    && Number(deliveryInfo.distanceKm) > maxCodKm;
  const isPayOnDeliverySelected =
    form.paymentMethod === 'Cash on Delivery' || form.paymentMethod === 'UPI on Delivery';

  useEffect(() => {
    if (isBeyondCodLimit && isPayOnDeliverySelected) {
      setForm((prev) => ({ ...prev, paymentMethod: 'Online Payment (Cashfree)' }));
    }
  }, [isBeyondCodLimit, isPayOnDeliverySelected]);

  if (!open) return null;

  const originalSubtotal = cart.reduce(
    (sum, item) => sum + Number(item.originalPrice || item.price) * item.qty,
    0
  );
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const offerSavings = Math.max(0, originalSubtotal - subtotal);
  const discountAmount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount || 0) : 0;
  const deliveryFee = deliveryInfo.ready ? deliveryInfo.fee : 0;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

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
      // Cashfree Online Payment flow
      if (form.paymentMethod === 'Online Payment (Cashfree)') {
        const cf = await createCashfreeOrder(
          {
            ...form,
            deliveryCoords,
            couponCode: appliedCoupon?.coupon?.code || '',
            items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
          },
          authToken
        );

        // Real Cashfree Checkout (sandbox or production keys configured in Cloudflare)
        if (cf.mode === 'sandbox' || cf.mode === 'production') {
          const Cashfree = await loadCashfreeSdk();
          const cashfree = Cashfree({ mode: cf.mode });
          const result = await cashfree.checkout({
            paymentSessionId: cf.paymentSessionId,
            redirectTarget: '_modal',
          });
          if (result?.error) {
            setError(result.error.message || 'Payment cancelled or failed.');
            setSubmitting(false);
            return;
          }
          // Verify payment status strictly on the server before creating the order
          const verified = await verifyCashfreePayment(
            { cfOrderId: cf.orderId, status: 'PAID' },
            authToken
          );
          if (!verified.verified) {
            setError(verified.error || 'Payment not completed or could not be verified.');
            setSubmitting(false);
            return;
          }
          const order = await createOrder(
            {
              ...form,
              paymentMethod: `Cashfree Online (${verified.paymentRef})`,
              deliveryCoords,
              couponCode: appliedCoupon?.coupon?.code || '',
              items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
            },
            authToken
          );
          setPlacedOrder(order);
          setCashfreeSession(null);
          setAppliedCoupon(null);
          setCouponInput('');
          setDeliveryCoords(null);
          onClear();
          onOrderSuccess();
          setSubmitting(false);
          return;
        }

        // Built-in Sandbox Demo Mode fallback (when dummy keys are active)
        setCashfreeSession(cf);
        setSubmitting(false);
        return;
      }

      const order = await createOrder(
        {
          ...form,
          deliveryCoords,
          couponCode: appliedCoupon?.coupon?.code || '',
          items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
        },
        authToken
      );
      setPlacedOrder(order);
      setAppliedCoupon(null);
      setCouponInput('');
      setDeliveryCoords(null);
      onClear();
      onOrderSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmCashfree(simStatus) {
    if (!cashfreeSession) return;
    setError('');
    setSubmitting(true);
    try {
      const verified = await verifyCashfreePayment(
        { cfOrderId: cashfreeSession.orderId, status: simStatus },
        authToken
      );
      if (!verified.verified) {
        setError(verified.error || 'Payment not verified.');
        return;
      }
      const order = await createOrder(
        {
          ...form,
          paymentMethod: `Cashfree Online (${verified.paymentRef})`,
          deliveryCoords,
          couponCode: appliedCoupon?.coupon?.code || '',
          items: cart.map((c) => ({ productId: c.id, qty: c.qty })),
        },
        authToken
      );
      setPlacedOrder(order);
      setCashfreeSession(null);
      setAppliedCoupon(null);
      setCouponInput('');
      setDeliveryCoords(null);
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
    setCashfreeSession(null);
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
            <div style={{ display: 'grid', gap: 4, fontSize: '0.88rem', margin: '10px 0', padding: '8px 0', borderTop: '1px solid rgba(0,0,0,0.1)', borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal</span>
                <span>{formatINR(placedOrder.subtotal ?? placedOrder.total)}</span>
              </div>
              {Number(placedOrder.discountAmount) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--brand)' }}>
                  <span>Coupon Discount ({placedOrder.couponCode})</span>
                  <span>- {formatINR(placedOrder.discountAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Delivery Fee{placedOrder.deliveryDistanceKm != null ? ` (${placedOrder.deliveryDistanceKm} km)` : ''}</span>
                <span>{Number(placedOrder.deliveryFee) > 0 ? formatINR(placedOrder.deliveryFee) : 'FREE'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                <span>Grand Total</span>
                <span>{formatINR(placedOrder.total)}</span>
              </div>
            </div>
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
                  placeholder="+91 73960 54974"
                />
              </div>
              <div className="form-group">
                <label>Delivery Address (Search &amp; Select Location) *</label>
                <AddressAutocomplete
                  value={form.address}
                  onChange={(val) => setForm({ ...form, address: val })}
                  onCoordsChange={setDeliveryCoords}
                  required
                />
              </div>
              <div className="form-group">
                <label>Payment Method</label>
                <select
                  className="select"
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  <option value="Cash on Delivery" disabled={isBeyondCodLimit}>
                    Cash on Delivery{isBeyondCodLimit ? ` (Only within ${maxCodKm} km)` : ''}
                  </option>
                  <option value="UPI on Delivery" disabled={isBeyondCodLimit}>
                    UPI on Delivery{isBeyondCodLimit ? ` (Only within ${maxCodKm} km)` : ''}
                  </option>
                  <option value="Online Payment (Cashfree)">Online Payment (Cashfree)</option>
                  <option value="Store Pickup">Store Pickup</option>
                </select>
                {isBeyondCodLimit && (
                  <p style={{ fontSize: '0.8rem', color: '#b45309', marginTop: 6 }}>
                    Your location is <strong>{deliveryInfo.distanceKm} km</strong> away. Cash on Delivery & UPI on Delivery are available only within <strong>{maxCodKm} km</strong>. Please use <strong>Online Payment (Cashfree)</strong> or <strong>Store Pickup</strong>.
                  </p>
                )}
              </div>

              {/* Detailed Price Breakdown */}
              <div
                style={{
                  background: 'var(--brand-light)',
                  border: '1px solid rgba(0,121,107,0.2)',
                  padding: 14,
                  borderRadius: 12,
                  display: 'grid',
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                <strong style={{ fontSize: '0.9rem', color: 'var(--ink)', borderBottom: '1px solid rgba(2,48,71,0.1)', paddingBottom: 6 }}>
                  Detailed Price Breakdown
                </strong>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                  <span>Items Subtotal ({cart.reduce((s, i) => s + i.qty, 0)} item{cart.reduce((s, i) => s + i.qty, 0) === 1 ? '' : 's'})</span>
                  <span>{formatINR(offerSavings > 0 ? originalSubtotal : subtotal)}</span>
                </div>
                {offerSavings > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--brand)', fontWeight: 700 }}>
                    <span>Special Offer Savings</span>
                    <span>- {formatINR(offerSavings)}</span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: 'var(--brand)', fontWeight: 700 }}>
                    <span>Coupon Discount ({appliedCoupon?.coupon?.code})</span>
                    <span>- {formatINR(discountAmount)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', gap: 10 }}>
                  <span>
                    Delivery Fee
                    <span className="muted" style={{ display: 'block', fontSize: '0.75rem' }}>
                      {deliveryInfo.label}
                    </span>
                  </span>
                  <strong style={{ whiteSpace: 'nowrap', color: deliveryInfo.ready && deliveryFee === 0 ? 'var(--brand)' : 'var(--ink)' }}>
                    {deliveryInfo.ready
                      ? (deliveryFee === 0 ? 'FREE' : formatINR(deliveryFee))
                      : '—'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed rgba(2,48,71,0.2)', paddingTop: 8, marginTop: 2 }}>
                  <strong>Grand Total</strong>
                  <span className="price-tag">{formatINR(total)}</span>
                </div>
              </div>

              {cashfreeSession && (
                <div className="alert alert-info" style={{ display: 'grid', gap: 10 }}>
                  <div>
                    <strong>Cashfree Payment ({cashfreeSession.mode === 'sandbox-demo' ? 'Sandbox Demo Mode' : cashfreeSession.mode})</strong>
                    <p style={{ fontSize: '0.84rem', marginTop: 4 }}>
                      Order Ref: <code>{cashfreeSession.orderId}</code> • Payable: <strong>{formatINR(cashfreeSession.amount)}</strong>
                    </p>
                    {cashfreeSession.message && (
                      <p style={{ fontSize: '0.78rem', marginTop: 4 }}>{cashfreeSession.message}</p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={submitting}
                      onClick={() => handleConfirmCashfree('PAID')}
                    >
                      {submitting ? 'Verifying...' : 'Simulate Paid & Place Order'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={submitting}
                      onClick={() => { setCashfreeSession(null); setError('Payment cancelled.'); }}
                    >
                      Cancel Payment
                    </button>
                  </div>
                </div>
              )}

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting || Boolean(cashfreeSession)}>
                {submitting
                  ? 'Placing Order...'
                  : form.paymentMethod === 'Online Payment (Cashfree)'
                    ? `Pay via Cashfree (${formatINR(total)})`
                    : `Checkout & Place Order (${formatINR(total)})`}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
