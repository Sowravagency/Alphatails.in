import { Link } from 'react-router-dom';
import {
  Droplets, ShieldPlus, Scissors, Ear, Sparkles,
  Sun, Heart, ShoppingBag, Package, ArrowRight, HeartHandshake, Calendar
} from 'lucide-react';
import { formatINR } from '../api.js';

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

export default function HomePage({ data, onAddToCart }) {
  const featuredProducts = (data?.products || []).slice(0, 3);

  return (
    <div>
      {/* Vetic-Style Desktop & Tablet Split Bento Hero */}
      <section className="vetic-hero">
        <div className="container vetic-hero-grid">
          {/* Left: 3x3 Quick Access Card */}
          <div className="quick-grid-card">
            <div className="quick-grid-3x3">
              {QUICK_TILES.map((tile) => {
                const Icon = tile.icon;
                return (
                  <Link key={tile.label} to={tile.to} className="quick-tile">
                    <div className="quick-tile-box">
                      <span className={`quick-badge tone-${tile.badgeTone}`}>{tile.badge}</span>
                      <div className="quick-icon-circle">
                        <Icon size={28} strokeWidth={1.9} />
                      </div>
                    </div>
                    <span className="quick-tile-label">{tile.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right: 2 + 1 Photo Bento Showcase */}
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
                  <h2>Trusted Grooming & Pet Essentials</h2>
                  <p>Live slot booking, transparent breed-size pricing & curated store pickup.</p>
                </div>
                <Link to="/appointment" className="btn btn-primary btn-sm">
                  <Calendar size={15} /> Book Slot
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Overview */}
      <section className="section section-tint">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Our Grooming Menu</span>
            <h2>Three Specialized Care Categories</h2>
            <p>Choose the exact service and breed size for your pet, then pick an open time slot.</p>
          </div>

          <div className="grid-3">
            <div className="card">
              <div className="card-icon"><Droplets size={22} /></div>
              <h3>1. Bathing</h3>
              <p className="muted" style={{ marginBottom: 14, flex: 1 }}>
                Bathing & Drying (₹499–₹799) and Premium / Medicated Bathing (₹699–₹999) tailored
                for Small, Medium, Large & Extra Large breeds.
              </p>
              <Link to="/appointment?category=bathing" className="btn btn-outline btn-sm">
                Book Bathing <ArrowRight size={15} />
              </Link>
            </div>

            <div className="card">
              <div className="card-icon"><Scissors size={22} /></div>
              <h3>2. Nails & Sanitary Cuts</h3>
              <p className="muted" style={{ marginBottom: 14, flex: 1 }}>
                Quick hygiene care: Nails Cutting & Filing (₹300), Ear Cleaning (₹200), Sanitary Cut
                (₹300), and Sanitary + Face Cut (₹500).
              </p>
              <Link to="/appointment?category=nails-sanitary" className="btn btn-outline btn-sm">
                Book Hygiene <ArrowRight size={15} />
              </Link>
            </div>

            <div className="card">
              <div className="card-icon"><Sparkles size={22} /></div>
              <h3>3. Full Grooming</h3>
              <p className="muted" style={{ marginBottom: 14, flex: 1 }}>
                Zero Grooming, Plain Grooming, Puppy Cut, Summer Cut, Teddy Bear Cut, Premium Cut &
                Anesthesia-assisted Grooming across Small, Medium & Large breeds.
              </p>
              <Link to="/appointment?category=grooming" className="btn btn-outline btn-sm">
                Book Grooming <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Shop */}
      <section className="section">
        <div className="container">
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, maxWidth: '100%' }}>
            <div>
              <span className="eyebrow">AlphaTails Store</span>
              <h2>Popular Pet Essentials</h2>
              <p>Freshly stocked in our studio and available for delivery or pickup.</p>
            </div>
            <Link to="/shop" className="btn btn-primary btn-sm">
              View All Products <ArrowRight size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {featuredProducts.map((product) => (
              <div key={product.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span className="badge badge-teal">{product.category}</span>
                  {product.badge && <span className="badge badge-confirmed">{product.badge}</span>}
                </div>
                <h3>{product.name}</h3>
                <p className="muted" style={{ fontSize: '0.9rem', marginBottom: 16, flex: 1 }}>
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

      {/* Trust CTA */}
      <section className="section section-tint">
        <div className="container">
          <div className="card" style={{ background: '#ffffff', borderColor: 'rgba(0,121,107,0.2)', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
            <div style={{ maxWidth: 620 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <HeartHandshake size={24} color="#00796B" />
                <h3>Need Advice on Coat Care or Sizing?</h3>
              </div>
              <p className="muted">
                Not sure whether your pet needs a medicated bath, summer cut, or anesthesia-assisted
                grooming? Reach out to our groomers anytime.
              </p>
            </div>
            <Link to="/contact" className="btn btn-primary">
              Contact Our Studio
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
