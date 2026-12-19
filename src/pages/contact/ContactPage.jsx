import "./contact.css";
import { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send } from 'lucide-react';
import { sendContactMessage } from '../../api.js';

export default function ContactPage({ settings }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', message: '' });
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      await sendContactMessage(form);
      setStatus({ type: 'success', text: 'Message sent! Our team will get back to you soon.' });
      setForm({ name: '', phone: '', email: '', message: '' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">Get In Touch</span>
            <h2>Contact AlphaTails Studio</h2>
            <p>Questions about grooming packages, special breed coats, or store orders? Message us below.</p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid-2">
          <div className="card">
            <h3 style={{ marginBottom: 16 }}>Studio Information</h3>
            <div style={{ display: 'grid', gap: 18 }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="card-icon" style={{ marginBottom: 0 }}><MapPin size={20} /></div>
                <div>
                  <strong>Address</strong>
                  <p className="muted">{settings?.address || 'AlphaTails Pet Studio, Bengaluru'}</p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="card-icon" style={{ marginBottom: 0 }}><Phone size={20} /></div>
                <div>
                  <strong>Phone / WhatsApp</strong>
                  <p className="muted">
                    <a
                      href={`tel:${(settings?.phone && settings.phone !== '+91 98765 43210' ? settings.phone : '+91 86392 15804').replace(/\s+/g, '')}`}
                      style={{ color: 'var(--brand)', fontWeight: 600 }}
                    >
                      {settings?.phone && settings.phone !== '+91 98765 43210' ? settings.phone : '+91 86392 15804'}
                    </a>
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="card-icon" style={{ marginBottom: 0 }}><Mail size={20} /></div>
                <div>
                  <strong>Email</strong>
                  <p className="muted">
                    <a
                      href="https://mail.google.com/mail/?view=cm&fs=1&to=alphatails.support%40gmail.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--brand)', fontWeight: 600 }}
                    >
                      alphatails.support@gmail.com
                    </a>
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <div className="card-icon" style={{ marginBottom: 0 }}><Clock size={20} /></div>
                <div>
                  <strong>Studio Hours</strong>
                  <p className="muted">Mon – Sun: 9:30 AM – 7:30 PM</p>
                </div>
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 16 }}>Send Us a Message</h3>
            {status && (
              <div className={`alert ${status.type === 'success' ? 'alert-success' : 'alert-error'}`}>
                {status.text}
              </div>
            )}
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Your Name *</label>
                <input
                  className="input"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter your name"
                />
              </div>
              <div className="form-group">
                <label>Phone Number</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 86392 15804"
                />
              </div>
              <div className="form-group">
                <label>Email Address</label>
                <input
                  className="input"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                />
              </div>
              <div className="form-group">
                <label>Message *</label>
                <textarea
                  className="textarea"
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us about your pet or inquiry..."
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={sending}>
                <Send size={16} />
                {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
}
