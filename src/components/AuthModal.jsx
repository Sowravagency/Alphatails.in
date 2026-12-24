import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { X, Lock } from 'lucide-react';
import { authLogin, authSignup } from '../api.js';

export default function AuthModal({ open, title, subtitle, onClose, onAuthSuccess, onAdminLogin }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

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
        if (res.isAdmin) {
          if (res.requiresPin || !form.password) {
            setError('Please enter your Admin PIN in the password field.');
            return;
          }
          if (onAdminLogin) onAdminLogin(form.password);
          onClose();
          navigate('/account', { replace: true });
          return;
        }
        onAuthSuccess(res.token, res.user);
        onClose();
      } else {
        const res = await authSignup(form);
        onAuthSuccess(res.token, res.user);
        onClose();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-modal-backdrop" onClick={onClose}>
      <div className="auth-modal-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="auth-modal-close" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
          <div className="card-icon" style={{ marginBottom: 0 }}>
            <Lock size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.2rem' }}>{title || 'Sign In to Continue'}</h3>
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              {subtitle || 'Log in or create an account to complete this action.'}
            </p>
          </div>
        </div>

        <div className="tabs" style={{ marginBottom: 16 }}>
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

        {error && <div className="alert alert-error">{error}</div>}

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
            <input
              type="password"
              className="input"
              required
              minLength={mode === 'signup' ? 6 : 1}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={mode === 'signup' ? 'Minimum 6 characters' : 'Enter your password'}
            />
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
                <Link to="/privacy" onClick={onClose} style={{ color: 'var(--brand)', fontWeight: 700, textDecoration: 'underline' }}>
                  Privacy Policy (DPDP Act, 2023)
                </Link>.
              </span>
            </label>
          )}

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Please wait...' : mode === 'login' ? 'Log In & Continue' : 'Sign Up & Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
