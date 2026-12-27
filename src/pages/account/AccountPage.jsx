import "./account.css";
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { User, LogOut, Calendar, ShoppingBag, ArrowRight, Trash2, Download, Eye, EyeOff } from 'lucide-react';
import { authLogin, authSignup, authMe, authForgotPassword, authResetPassword, cancelOrder, deleteAccount, formatINR } from '../../api.js';

export default function AccountPage({ user, token, authLoading = false, onAuthSuccess, onAdminLogin, onLogout }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState({ orders: [], bookings: [] });

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  useEffect(() => {
    if (token && user) {
      authMe(token)
        .then((res) => setHistory({ orders: res.orders || [], bookings: res.bookings || [] }))
        .catch(() => {});
    }
  }, [token, user]);

  function handleDownloadMyData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: 'AlphaTails (DPDP Act, 2023 Data Access Export)',
      profile: user,
      orders: history.orders,
      bookings: history.bookings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'alphatails-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteMyAccount() {
    if (!window.confirm('Permanently delete your AlphaTails account and active sessions? This cannot be undone.')) {
      return;
    }
    try {
      await deleteAccount(token);
      onLogout();
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCancelOrder(orderId) {
    if (!window.confirm(`Cancel order ${orderId}? Stock will be automatically restored.`)) return;
    setError('');
    try {
      await cancelOrder(orderId, token);
      const res = await authMe(token);
      setHistory({ orders: res.orders || [], bookings: res.bookings || [] });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || !form.email.trim()) return;
    setError('');
    setResetNotice('');
    setSubmitting(true);
    try {
      const res = await authForgotPassword(form.email);
      setResetNotice(
        res.demoResetCode
          ? `New OTP sent! Demo code: ${res.demoResetCode}`
          : res.message
      );
      setResendCooldown(30);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPasswordSubmit(e) {
    e.preventDefault();
    setError('');
    setResetNotice('');
    setSubmitting(true);
    try {
      if (resetStep === 1) {
        const res = await authForgotPassword(form.email);
        setResetNotice(
          res.demoResetCode
            ? `${res.message} Demo code: ${res.demoResetCode}`
            : res.message
        );
        setResetStep(2);
        setResendCooldown(30);
      } else {
        const res = await authResetPassword({
          email: form.email,
          code: resetCode,
          newPassword,
        });
        setResetNotice(res.message);
        setResetStep(1);
        setResetCode('');
        setNewPassword('');
        setMode('login');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (mode === 'signup' && !dpdpConsent) {
      setError('Please accept the Privacy Policy (DPDP Act, 2023) to create your account.');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await authLogin({ email: form.email, password: form.password });
        // Admin email activates Admin Dashboard strictly inside /account (no /admin URL!)
        if (res.isAdmin) {
          if (res.requiresPin || !form.password) {
            setError('Please enter your Admin PIN in the password field.');
            return;
          }
          if (onAdminLogin) onAdminLogin(form.password);
          return;
        }
        onAuthSuccess(res.token, res.user);
        navigate(redirectPath, { replace: true });
      } else {
        const res = await authSignup(form);
        onAuthSuccess(res.token, res.user);
        navigate(redirectPath, { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (token && !user && authLoading) {
    return (
      <section className="section">
        <div className="container" style={{ maxWidth: 460 }}>
          <div className="card" style={{ textAlign: 'center', padding: 36 }}>
            <div className="card-icon" style={{ margin: '0 auto 12px' }}>
              <User size={24} />
            </div>
            <h3>Loading your profile...</h3>
            <p className="muted" style={{ marginTop: 6, fontSize: '0.9rem' }}>
              Restoring your AlphaTails session.
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (user && token) {
    return (
      <section className="section">
        <div className="container">
          <div className="card" style={{ marginBottom: 24, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="card-icon" style={{ marginBottom: 0 }}><User size={22} /></div>
              <div>
                <h2 style={{ fontSize: '1.35rem' }}>{user.name}</h2>
                <p className="muted" style={{ fontSize: '0.9rem' }}>{user.email} • {user.phone}</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={handleDownloadMyData}>
                <Download size={14} /> Download My Data
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={onLogout}>
                <LogOut size={15} /> Log Out
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteMyAccount}>
                <Trash2 size={14} /> Delete My Account &amp; Data
              </button>
            </div>
          </div>

          <div className="grid-2" style={{ alignItems: 'start' }}>
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <Calendar size={18} color="#00796B" />
                <h3>My Appointments ({history.bookings.length})</h3>
              </div>
              {history.bookings.length === 0 ? (
                <div>
                  <p className="muted" style={{ marginBottom: 12 }}>You haven't booked a grooming slot yet.</p>
                  <Link to="/appointment" className="btn btn-primary btn-sm">
                    Book a Slot <ArrowRight size={14} />
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {history.bookings.map((b) => (
                    <div key={b.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong>{b.serviceName} ({b.size})</strong>
                        <span className={`badge badge-${b.status}`}>{b.status}</span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                        {b.petName} • {b.date} at {b.timeSlot} • <strong>{formatINR(b.price)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <ShoppingBag size={18} color="#00796B" />
                <h3>My Orders ({history.orders.length})</h3>
              </div>
              {history.orders.length === 0 ? (
                <div>
                  <p className="muted" style={{ marginBottom: 12 }}>You haven't placed any store orders yet.</p>
                  <Link to="/shop" className="btn btn-primary btn-sm">
                    Browse Shop <ArrowRight size={14} />
                  </Link>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {history.orders.map((o) => {
                    const canCancel = o.status === 'pending' || o.status === 'processing';
                    const isLocked = o.status === 'packed' || o.status === 'shipped' || o.status === 'completed';
                    return (
                    <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong>{o.id}</strong>
                        <span className={`badge badge-${o.status === 'packed' || o.status === 'shipped' ? 'confirmed' : o.status}`}>
                          {o.status}
                        </span>
                      </div>
                      <div className="muted" style={{ fontSize: '0.84rem', marginTop: 4 }}>
                        {o.items.map((it) => `${it.name} ×${it.qty}`).join(', ')}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <span style={{ fontWeight: 700, color: 'var(--brand)' }}>
                          {formatINR(o.total)}
                        </span>
                        {canCancel ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => handleCancelOrder(o.id)}
                          >
                            Cancel Order
                          </button>
                        ) : isLocked ? (
                          <button type="button" className="btn btn-sm btn-outline" disabled title="Order is already packed">
                            Cannot Cancel ({o.status})
                          </button>
                        ) : null}
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 460 }}>
        <div className="card" style={{ padding: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <div className="card-icon" style={{ marginBottom: 0 }}><User size={22} /></div>
            <div>
              <h2 style={{ fontSize: '1.35rem' }}>{mode === 'login' ? 'Welcome Back' : 'Create Account'}</h2>
              <p className="muted" style={{ fontSize: '0.86rem' }}>
                {mode === 'login'
                  ? 'Log in to place orders or book grooming slots.'
                  : 'Sign up once for fast orders and appointment booking.'}
              </p>
            </div>
          </div>

          <div className="tabs" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => { setMode('login'); setError(''); }}
            >
              Log In
            </button>
            <button
              type="button"
              className={`tab-btn ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => { setMode('signup'); setError(''); }}
            >
              Sign Up
            </button>
          </div>

          {error && <div className="alert alert-error" role="alert" style={{ fontWeight: 600 }}>{error}</div>}
          {resetNotice && <div className="alert alert-success">{resetNotice}</div>}

          {mode === 'forgot' ? (
            <form onSubmit={handleForgotPasswordSubmit}>
              <div className="form-group">
                <label>Registered Email Address *</label>
                <input
                  type="email"
                  className="input"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  disabled={resetStep === 2}
                />
              </div>
              {resetStep === 2 && (
                <>
                  <div className="form-group">
                    <label>6-Digit Reset Code *</label>
                    <input
                      className="input"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="Enter 6-digit code"
                    />
                  </div>
                  <div className="form-group">
                    <label>New Password *</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        className="input"
                        style={{ paddingRight: 42 }}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 6 characters"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((v) => !v)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        style={{
                          position: 'absolute',
                          right: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          padding: 4,
                          cursor: 'pointer',
                          color: 'var(--ink-muted)',
                          display: 'inline-flex',
                        }}
                      >
                        {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>
                </>
              )}
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                {submitting ? 'Please wait...' : resetStep === 1 ? 'Send Reset Code' : 'Reset Password'}
              </button>
              {resetStep === 2 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ width: '100%', marginTop: 10 }}
                  disabled={submitting || resendCooldown > 0}
                  onClick={handleResendOtp}
                >
                  {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              )}
              <button
                type="button"
                className="btn btn-outline btn-sm"
                style={{ width: '100%', marginTop: 10 }}
                onClick={() => { setMode('login'); setResetStep(1); setResendCooldown(0); setError(''); }}
              >
                ← Back to Log In
              </button>
            </form>
          ) : (
          <form onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <>
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    className="input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Your full name"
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
              </>
            )}

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                className="input"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </div>

            <div className="form-group">
              <label>Password *</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input"
                  style={{ paddingRight: 42 }}
                  required
                  minLength={mode === 'signup' ? 6 : 1}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: 10,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    padding: 4,
                    cursor: 'pointer',
                    color: 'var(--ink-muted)',
                    display: 'inline-flex',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: '0.82rem', color: 'var(--ink-muted)', marginBottom: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={dpdpConsent}
                  onChange={(e) => setDpdpConsent(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  I consent to AlphaTails collecting my name, phone, email, and order/booking details as per the{' '}
                  <Link to="/privacy" style={{ color: 'var(--brand)', fontWeight: 700, textDecoration: 'underline' }}>
                    Privacy Policy (DPDP Act, 2023)
                  </Link>.
                </span>
              </label>
            )}

            {mode === 'login' && (
              <div style={{ textAlign: 'right', marginTop: -6, marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => { setMode('forgot'); setResetStep(1); setError(''); setResetNotice(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--brand)', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}
                >
                  Forgot Password?
                </button>
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Please wait...' : mode === 'login' ? 'Log In' : 'Create Account'}
            </button>
          </form>
          )}
        </div>
      </div>
    </section>
  );
}
