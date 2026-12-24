import "./privacy.css";
import { ShieldCheck, Lock, Mail, Phone, MapPin, AlertTriangle, Clock, Users } from 'lucide-react';

export default function PrivacyPage({ settings }) {
  const email = settings?.email || 'alphatails.support@gmail.com';
  const phone = settings?.phone || '+91 73960 54974';
  const address =
    settings?.address ||
    '18-2-268/12, Abbanna Colony Rd, opp. sonovision, Korlagunta, Tirupati, Andhra Pradesh 517501';

  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">DPDP Act, 2023 &amp; DPDP Rules (Nov 2025 / Nov 2026 Updates)</span>
            <h2>Privacy Policy &amp; Data Protection</h2>
            <p>
              AlphaTails protects your personal data under India&apos;s Digital Personal Data Protection
              (DPDP) Act, 2023 and the notified DPDP Rules, 2025 — aligned with MeitY&apos;s November 2026
              Consent Manager milestone and May 2027 full-compliance roadmap.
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
              <h3>2. Itemized Notice — Data Collected &amp; Specific Purpose</h3>
              <p>In line with the DPDP Rules&apos; plain-language, itemized notice standard, we collect only what is necessary:</p>
              <ul>
                <li><strong>Account Credentials:</strong> Full name, email address, phone number, and hashed password (PBKDF2-SHA256) — used strictly to authenticate your profile and manage your orders/bookings.</li>
                <li><strong>Order &amp; Delivery Data:</strong> Delivery address, optional map coordinates (for bike/courier delivery fee calculation), and ordered items — used strictly to deliver your purchase.</li>
                <li><strong>Appointment &amp; Pet Care Data:</strong> Pet name, breed, selected service, preferred date/time slot, and care notes — used strictly to perform grooming or veterinary consultation services.</li>
                <li><strong>Support Inquiries:</strong> Name, phone/email, and message from our Contact page — used strictly to respond to your request.</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3>3. Consent, Withdrawal &amp; Consent Managers (Nov 2026 Milestone)</h3>
              <p>
                By creating an account, booking a service, or placing an order, you provide free, specific, informed,
                and unambiguous consent for the itemized purposes above.
              </p>
              <ul>
                <li><strong>Easy Withdrawal:</strong> You may withdraw consent at any time by deleting your account in your Profile or emailing our Grievance Officer.</li>
                <li><strong>Consent Manager Readiness:</strong> In accordance with the DPDP Rules&apos; November 2026 Consent Manager provisions, AlphaTails supports transparent, user-controlled consent records and honors valid withdrawal requests without friction.</li>
                <li><strong>No Data Selling:</strong> We never sell, rent, or trade your personal data to advertisers or third-party data brokers.</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Lock size={18} color="#00796B" /> 4. Technical &amp; Organizational Security Safeguards
              </h3>
              <ul>
                <li><strong>Encrypted Transport:</strong> Strict HTTPS (TLS) with HSTS Preload, CSP, COOP, CORP, X-Frame-Options (<code>DENY</code>), and <code>nosniff</code> headers.</li>
                <li><strong>Password Protection:</strong> Passwords are never stored in plain text — hashed using PBKDF2-SHA256 (100,000 iterations) with unique random salts.</li>
                <li><strong>Database Security:</strong> Row Level Security (RLS) enabled on all Supabase PostgreSQL tables; all customer data is accessed exclusively server-side.</li>
                <li><strong>Automatic Session Timeout:</strong> Both Customer Profiles and the Admin Dashboard automatically log out after <strong>2 hours of inactivity</strong>.</li>
                <li><strong>Restricted Admin Access:</strong> Direct <code>/admin</code> URLs are disabled; admin login is allowed only through the authenticated profile flow with brute-force rate limiting (5 attempts / 15 minutes).</li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <AlertTriangle size={18} color="#00796B" /> 5. Personal Data Breach Notification
              </h3>
              <p>
                In the unlikely event of a personal data breach affecting your information, AlphaTails will notify
                both the <strong>Data Protection Board of India (DPBI)</strong> and affected users promptly with clear
                details of the incident, potential impact, and immediate steps taken to protect your data, as required
                under the DPDP Rules.
              </p>
            </div>

            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Clock size={18} color="#00796B" /> 6. Data Retention, Deletion &amp; Phased Compliance Roadmap
              </h3>
              <ul>
                <li><strong>No Indefinite Hoarding:</strong> Personal data is retained only for as long as needed to fulfill orders, bookings, warranty/support requests, or legal accounting obligations.</li>
                <li><strong>Instant Account Deletion:</strong> Logged-in users can permanently delete their account and active sessions at any time via <strong>&ldquo;Delete My Account &amp; Data&rdquo;</strong> in the Profile page.</li>
                <li><strong>DPDP Enforcement Alignment:</strong>
                  <ul style={{ marginTop: 6 }}>
                    <li><em>Nov 2025:</em> Data Protection Board of India (DPBI) operationalized.</li>
                    <li><em>Nov 2026:</em> Consent Manager registration &amp; compliance milestone active.</li>
                    <li><em>May 13, 2027:</em> Full substantive Data Fiduciary compliance deadline — AlphaTails already implements core notice, security, deletion, and grievance safeguards ahead of schedule.</li>
                  </ul>
                </li>
              </ul>
            </div>

            <div className="privacy-section">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Users size={18} color="#00796B" /> 7. Children&apos;s Data Protection
              </h3>
              <p>
                AlphaTails accounts, online orders, and service bookings are intended for adults (18 years and older).
                We do not knowingly collect or process personal data of children without verifiable parental consent
                as mandated under the DPDP Act and Rules.
              </p>
            </div>

            <div className="privacy-section">
              <h3>8. Your Rights, Grievance Officer &amp; DPBI Redressal</h3>
              <p>
                Under the DPDP Act, 2023, you have the right to <strong>access</strong>, <strong>correct</strong>,
                and <strong>erase</strong> your personal data, withdraw consent, and nominate another individual to
                exercise your rights in case of incapacity. You also have the right to lodge a complaint with the
                <strong> Data Protection Board of India (DPBI)</strong> if a grievance is not resolved satisfactorily.
              </p>
              <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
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
                Last updated: December 2026 (aligned with DPDP Act, 2023 &amp; DPDP Rules, 2025 / Nov 2026 milestone)
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
