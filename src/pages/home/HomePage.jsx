import "./home.css";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Droplets, ShieldPlus, Scissors, Ear, Sparkles, Sun, Heart,
  ShoppingBag, Package, ArrowRight, Calendar, Star, MapPin,
  Clock, Phone, ShieldCheck, ChevronDown, CheckCircle2, PawPrint
} from 'lucide-react';
import { formatINR } from '../../api.js';

const QUICK_TILES = [
  { label: 'Bathing & Drying', badge: '₹499+', badgeTone: 'deal', icon: Droplets, to: '/appointment?category=bathing' },
  { label: 'Medicated Bath', badge: '₹699+', badgeTone: 'deal', icon: ShieldPlus, to: '/appointment?category=bathing' },
  { label: 'Nail Cutting', badge: '₹300', badgeTone: 'price', icon: Scissors, to: '/appointment?category=nails-sanitary' },
  { label: 'Ear Cleaning', badge: '₹200', badgeTone: 'price', icon: Ear, to: '/appointment?category=nails-sanitary' },
  { label: 'Sanitary Cut', badge: '₹300', badgeTone: 'price', icon: Sparkles, to: '/appointment?category=nails-sanitary' },
  { label: 'Puppy Cut (4mm)', badge: 'Popular', badgeTone: 'new', icon: Heart, to: '/appointment?category=grooming' },
  { label: 'Summer Cut', badge: '₹1,999+', badgeTone: 'deal', icon: Sun, to: '/appointment?category=grooming' },
  { label: 'Dog Food', badge: 'In Stock', badgeTone: 'fast', icon: ShoppingBag, to: '/shop' },
  { label: 'Bath & Care', badge: 'Shop', badgeTone: 'deal', icon: Package, to: '/shop' },
];

const REVIEWS = [
  {
    name: 'Ananya R.',
    pet: 'Golden Retriever • Bruno',
    text: 'Super clean studio and gentle staff! Bruno came back fluffy, calm, and smelling amazing after his medicated bath.',
  },
  {
    name: 'Karthik M.',
    pet: 'Shih Tzu • Mochi',
    text: 'The Teddy Bear cut was spotless and booking the exact time slot online saved us any waiting time at the studio.',
  },
  {
    name: 'Priya S.',
    pet: 'Beagle • Coco',
    text: 'Transparent breed-size pricing and they stock great oatmeal shampoo and treats right at the counter.',
  },
];

const FAQS = [
  {
    q: 'How are grooming prices calculated for breed sizes?',
    a: 'Bathing starts at ₹499 (Small) up to ₹799 (Extra Large). For full grooming, Medium breeds add ₹200 and Large breeds add ₹300 to the Small breed price. All prices are shown upfront before you confirm your slot.',
  },
  {
    q: 'How do time slots and day blocking work?',
    a: 'Only open grooming slots are selectable on the Appointment page. Once a slot is booked or blocked by our studio, it is automatically closed so there is zero double-booking or waiting.',
  },
  {
    q: 'Is Anesthesia + Grooming safe for anxious pets?',
    a: 'Yes, Anesthesia + Grooming (₹2,499 Small / ₹2,799 Medium / ₹2,999 Large) is carefully supervised for anxious or heavily matted pets. Please add coat details in your booking notes or call our studio first.',
  },
  {
    q: 'Can I pick up shop orders during my grooming visit?',
    a: 'Yes! Select Store Pickup at checkout on the Shop page and we will have your items ready when you arrive for your appointment.',
  },
];

export default function HomePage({ data, onAddToCart }) {
  const [sizeTab, setSizeTab] = useState('Small');
  const [openFaq, setOpenFaq] = useState(0);

  const products = (data?.products || []).slice(0, 6);
  const groomingServices = (data?.services || []).filter((s) => s.categoryId === 'grooming');
  const settings = data?.settings || {};

  return (
    <div>
      {/* 1. Split Bento Hero */}
      <section className="vetic-hero">
        <div className="container vetic-hero-grid">
          <div className="quick-grid-card">
            <h3 className="mobile-grid-heading">AlphaTails Care Menu</h3>
            <h2 className="our-service-heading">Our Service</h2>
  <div className="our-service-copy">
    <p>Gentle baths, hygiene trims, and full grooming for all coat types.</p>
    <p>Transparent breed-size pricing with live slot booking.</p>
  </div>
            <div className="quick-grid-3x3">
              {QUICK_TILES.map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link key={tile.label} to={tile.to} className="quick-tile">
                    <div className="quick-tile-box">
                      <span className={`quick-badge tone-${tile.badgeTone}`}>{tile.badge}</span>
                      <div className="quick-icon-circle">
                        <Icon size={26} strokeWidth={1.9} />
                      </div>
                    </div>
                    <span className="quick-tile-label">{tile.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="hero-bento">
            <div className="hero-bento-top">
              <div className="bento-photo">
                <img src="/images/studio-room.jpg" alt="AlphaTails modern pet care studio" />
              </div>
              <div className="bento-photo">
                <img src="/images/dog-bath.jpg" alt="Happy golden retriever getting a gentle bath" />
              </div>
            </div>
            <div className="bento-photo bento-photo-wide">
              <img src="/images/vet-pets.jpg" alt="AlphaTails groomer with golden retriever and cat" />
              <div className="bento-overlay">
                <div>
                  <h2>Everything Your Pet Needs, Under One Roof</h2>
                  <p>Live slot booking, breed-size pricing & curated pet essentials.</p>
                </div>
                <Link to="/appointment" className="btn btn-primary btn-sm">
                  <Calendar size={15} /> Book Slot
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust Metrics Strip */}
      <section className="trust-strip">
        <div className="container trust-strip-grid">
          <div className="trust-item">
            <strong>4.9 ★</strong>
            <span>Verified Pet Parent Rating</span>
          </div>
          <div className="trust-item">
            <strong>5,000+</strong>
            <span>Happy Grooming Sessions</span>
          </div>
          <div className="trust-item">
            <strong>100%</strong>
            <span>Sanitized Studio Tools</span>
          </div>
          <div className="trust-item">
            <strong>Same-Day</strong>
            <span>Store Pickup & Delivery</span>
          </div>
        </div>
      </section>

      {/* 3. Core Services "Under One Roof" */}
      <section className="section section-tint">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Services Under One Roof</span>
            <h2>Complete Bathing, Hygiene & Full Grooming</h2>
            <p>Pick the care package that fits your pet, then choose your preferred time slot online.</p>
          </div>

          <div className="grid-3">
            <div className="card service-pillar-card">
              <div className="card-icon"><Droplets size={22} /></div>
              <h3>1. Bathing</h3>
              <ul className="service-list">
                <li><CheckCircle2 size={15} /> Bathing & Drying: <strong>₹499 – ₹799</strong></li>
                <li><CheckCircle2 size={15} /> Medicated / Premium Bath: <strong>₹699 – ₹999</strong></li>
                <li><CheckCircle2 size={15} /> Small, Medium, Large & Extra Large</li>
              </ul>
              <Link to="/appointment?category=bathing" className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }}>
                Book Bathing <ArrowRight size={15} />
              </Link>
            </div>

            <div className="card service-pillar-card">
              <div className="card-icon"><Scissors size={22} /></div>
              <h3>2. Nails & Sanitary Cuts</h3>
              <ul className="service-list">
                <li><CheckCircle2 size={15} /> Nails Cutting & Filing: <strong>₹300</strong></li>
                <li><CheckCircle2 size={15} /> Ear Cleaning: <strong>₹200</strong></li>
                <li><CheckCircle2 size={15} /> Sanitary Cut: <strong>₹300</strong></li>
                <li><CheckCircle2 size={15} /> Sanitary + Face Cut: <strong>₹500</strong></li>
              </ul>
              <Link to="/appointment?category=nails-sanitary" className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }}>
                Book Hygiene <ArrowRight size={15} />
              </Link>
            </div>

            <div className="card service-pillar-card">
              <div className="card-icon"><Sparkles size={22} /></div>
              <h3>3. Full Grooming</h3>
              <ul className="service-list">
                <li><CheckCircle2 size={15} /> Zero / Plain / Summer / Puppy Cuts</li>
                <li><CheckCircle2 size={15} /> Premium & Teddy Bear Styling</li>
                <li><CheckCircle2 size={15} /> Anesthesia + Grooming: <strong>₹2,499+</strong></li>
              </ul>
              <Link to="/appointment?category=grooming" className="btn btn-primary btn-sm" style={{ marginTop: 'auto' }}>
                Book Grooming <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Grooming Price Guide */}
      <section className="section">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="eyebrow">Transparent Pricing</span>
              <h2>Full Grooming Rates by Breed Size</h2>
              <p>Live pricing pulled directly from our studio menu.</p>
            </div>

            <div className="tabs" style={{ marginBottom: 0 }}>
              {['Small', 'Medium', 'Large'].map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`tab-btn ${sizeTab === sz ? 'active' : ''}`}
                  onClick={() => setSizeTab(sz)}
                >
                  {sz} {sz === 'Medium' ? '(+₹200)' : sz === 'Large' ? '(+₹300)' : ''}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-3">
            {groomingServices.map((srv) => (
              <div key={srv.id} className="card price-preview-card">
                <h4 style={{ marginBottom: 6 }}>{srv.name}</h4>
                <p className="muted" style={{ fontSize: '0.86rem', marginBottom: 14, flex: 1 }}>
                  {srv.description}
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="price-tag">{formatINR(srv.prices?.[sizeTab] ?? Object.values(srv.prices)[0])}</span>
                  <Link to="/appointment?category=grooming" className="btn btn-outline btn-sm">
                    Select Slot
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Pet Supplies & Essentials Retail */}
      <section className="section section-tint">
        <div className="container">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 28 }}>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="eyebrow">AlphaTails Store</span>
              <h2>Shop Pet Food, Shampoos & Accessories</h2>
              <p>Real-time studio inventory available for delivery or walk-in pickup.</p>
            </div>
            <Link to="/shop" className="btn btn-primary btn-sm">
              View All Products <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {products.map((product) => (
              <div key={product.id} className="card">
                <div className="product-image-wrap">
                  {product.image ? (
                    <img src={product.image} alt={product.name} className="product-image" />
                  ) : (
                    <PawPrint size={34} color="#00796B" opacity={0.45} />
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="badge badge-teal">{product.category}</span>
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </span>
                </div>
                <h3>{product.name}</h3>
                <p className="muted" style={{ fontSize: '0.88rem', marginBottom: 16, flex: 1 }}>
                  {product.description}
                </p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="price-tag">{formatINR(product.price)}</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={product.stock <= 0}
                    onClick={() => onAddToCart(product)}
                  >
                    {product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Studio Location Banner */}
      <section className="section">
        <div className="container">
          <div className="studio-banner">
            <div>
              <span className="eyebrow">Visit AlphaTails Studio</span>
              <h2 style={{ marginBottom: 10 }}>Clean, Calm & Ready for Walk-Ins or Bookings</h2>
              <div className="studio-meta">
                <span><MapPin size={16} /> {settings.address || 'AlphaTails Pet Studio, Bengaluru'}</span>
                <span><Clock size={16} /> Mon – Sun: 9:30 AM – 7:30 PM</span>
                <span><Phone size={16} /> {settings.phone || '+91 98765 43210'}</span>
                <span><ShieldCheck size={16} /> Vet-Supervised Care Available</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/appointment" className="btn btn-primary">
                <Calendar size={17} /> Book Appointment
              </Link>
              <Link to="/contact" className="btn btn-outline">
                Contact Studio
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Pet Parent Reviews */}
      <section className="section section-tint">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Pet Parent Love</span>
            <h2>Trusted by Dogs, Cats & Their Humans</h2>
          </div>
          <div className="grid-3">
            {REVIEWS.map((r) => (
              <div key={r.name} className="card">
                <div style={{ display: 'flex', gap: 3, marginBottom: 12, color: '#00796B' }}>
                  {[...Array(5)].map((_, i) => <Star key={i} size={16} fill="#00796B" />)}
                </div>
                <p style={{ fontSize: '0.94rem', marginBottom: 16, flex: 1 }}>"{r.text}"</p>
                <div>
                  <strong style={{ display: 'block' }}>{r.name}</strong>
                  <span className="muted" style={{ fontSize: '0.82rem' }}>{r.pet}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FAQs */}
      <section className="section">
        <div className="container" style={{ maxWidth: 840 }}>
          <div className="section-header">
            <span className="eyebrow">FAQs</span>
            <h2>Common Questions</h2>
          </div>
          <div className="faq-list">
            {FAQS.map((item, idx) => (
              <div key={item.q} className={`faq-item ${openFaq === idx ? 'open' : ''}`}>
                <button
                  type="button"
                  className="faq-trigger"
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={18} />
                </button>
                {openFaq === idx && <p className="faq-answer">{item.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
