import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { X, Lock, Eye, EyeOff } from 'lucide-react';
import { authLogin, authSignup, authForgotPassword, authResetPassword } from '../api.js';

export default function AuthModal({ open, title, subtitle, onClose, onAuthSuccess, onAdminLogin }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetNotice, setResetNotice] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const t = setTimeout(() => setResendCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  if (!open) return null;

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
                <Link to="/privacy" onClick={onClose} style={{ color: 'var(--brand)', fontWeight: 700, textDecoration: 'underline' }}>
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
            {submitting ? 'Please wait...' : mode === 'login' ? 'Log In & Continue' : 'Sign Up & Continue'}
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
