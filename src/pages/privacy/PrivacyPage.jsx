import "./privacy.css";
import { ShieldCheck, Lock, Mail, Phone, MapPin } from 'lucide-react';

export default function PrivacyPage({ settings }) {
  const email = settings?.email || 'alphatails.support@gmail.com';
  const phone = settings?.phone || '+91 86392 15804';
  const address =
    settings?.address ||
    '18-2-268/12, Abbanna Colony Rd, opp. sonovision, Korlagunta, Tirupati, Andhra Pradesh 517501';

  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">DPDP Act, 2023 Compliant</span>
            <h2>Privacy Policy &amp; Data Protection</h2>
            <p>
              AlphaTails respects your privacy and protects personal data in accordance with India&apos;s
              Digital Personal Data Protection (DPDP) Act, 2023.
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="card privacy-card">
            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={18} color="#00796B" /> 1. Data Fiduciary Information
              </h3>
              <p>
                <strong>AlphaTails Pet Studio</strong> (&ldquo;we&rdquo;, &ldquo;our&rdquo;, &ldquo;us&rdquo;) acts as the
                Data Fiduciary for personal information collected through <strong>alphatails.in</strong>.
              </p>
            </div>

            <div className="privacy-section">
              <h3>2. Personal Data We Collect &amp; Purpose</h3>
              <p>We collect only the minimum information required to fulfill your bookings and orders:</p>
              <ul>
                <li><strong>Account Details:</strong> Full name, email address, phone number, and securely hashed password (PBKDF2-SHA256).</li>
                <li><strong>Order &amp; Delivery Data:</strong> Delivery address, optional map coordinates (to calculate delivery fee), and order items.</li>
                <li><strong>Booking &amp; Pet Details:</strong> Pet name, breed, selected service, appointment date/slot, and care notes.</li>
                <li><strong>Contact Messages:</strong> Name, phone/email, and inquiry message submitted on our Contact page.</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3>3. Consent &amp; No Third-Party Selling</h3>
              <p>
                By creating an account, booking a service, or placing an order, you provide explicit, informed consent
                for us to process your data solely for service fulfillment, order delivery, and customer support.
                <strong> We never sell, rent, or trade your personal data to advertisers or third-party brokers.</strong>
              </p>
            </div>

            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={18} color="#00796B" /> 4. Security Safeguards
              </h3>
              <ul>
                <li><strong>Encrypted Transport:</strong> Strict HTTPS (TLS) with HSTS Preload, CSP, COOP, CORP, and clickjacking protection.</li>
                <li><strong>Password Protection:</strong> Passwords are never stored in plain text — hashed using PBKDF2-SHA256 (100,000 iterations) with unique random salts.</li>
                <li><strong>Database Security:</strong> Row Level Security (RLS) enabled on all Supabase PostgreSQL tables; customer data is never exposed directly to browsers.</li>
                <li><strong>Automatic Session Timeout:</strong> Both Customer Profiles and the Admin Dashboard automatically log out after <strong>2 hours of inactivity</strong>.</li>
                <li><strong>Restricted Admin Access:</strong> Admin login is strictly restricted through the profile authentication flow with rate limiting (5 attempts / 15 minutes).</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3>5. Your Rights Under the DPDP Act, 2023</h3>
              <ul>
                <li><strong>Right to Access:</strong> View your profile, orders, and bookings anytime in your Account page.</li>
                <li><strong>Right to Correction:</strong> Contact us to correct any inaccurate personal details.</li>
                <li><strong>Right to Erasure &amp; Withdraw Consent:</strong> You may permanently delete your account and active sessions at any time using the <strong>&ldquo;Delete My Account &amp; Data&rdquo;</strong> button inside your Account page.</li>
                <li><strong>Right to Grievance Redressal:</strong> Contact our Grievance Officer below for any privacy concern.</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3>6. Grievance Officer &amp; Contact</h3>
              <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
                <p style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Mail size={16} color="#00796B" />
                  <a href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand)', fontWeight: 600 }}>
                    {email}
                  </a>
                </p>
                <p style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Phone size={16} color="#00796B" />
                  <a href={`tel:${phone.replace(/\s+/g, '')}`} style={{ color: 'var(--brand)', fontWeight: 600 }}>
                    {phone}
                  </a>
                </p>
                <p style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <MapPin size={16} color="#00796B" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>{address}</span>
                </p>
              </div>
              <p style={{ marginTop: 10, fontSize: '0.82rem' }}>
                Last updated: December 2026
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
