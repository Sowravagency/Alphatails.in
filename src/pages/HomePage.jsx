import { Link } from 'react-router-dom';
import { Calendar, ShoppingBag, Sparkles, Droplets, Scissors, HeartHandshake, ArrowRight } from 'lucide-react';
import { formatINR } from '../api.js';

export default function HomePage({ data, onAddToCart }) {
  const featuredProducts = (data?.products || []).slice(0, 3);

  return (
    <div>
      {/* Hero */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <span className="eyebrow">AlphaTails Pet Studio & Store</span>
            <h1>Happy Pets, Fresh Coats & Trusted Essentials</h1>
            <p>
              Book stress-free bathing, nail & sanitary hygiene, or breed-specific grooming slots
              online, and shop vet-approved nutrition, shampoos, and accessories.
            </p>
            <div className="hero-actions">
              <Link to="/appointment" className="btn btn-primary">
                <Calendar size={18} />
                Book Grooming Slot
              </Link>
              <Link to="/shop" className="btn btn-outline">
                <ShoppingBag size={18} />
                Explore Shop
              </Link>
            </div>
          </div>

          <div className="hero-card">
            <h3>Why Pet Parents Choose AlphaTails</h3>
            <p className="muted" style={{ fontSize: '0.92rem', marginTop: 6 }}>
              Transparent size-based pricing, sanitized tools, and live slot availability.
            </p>
            <div className="stat-grid">
              <div className="stat-box">
                <strong>₹499/-</strong>
                <span>Bathing starts at</span>
              </div>
              <div className="stat-box">
                <strong>₹200/-</strong>
                <span>Hygiene care from</span>
              </div>
              <div className="stat-box">
                <strong>₹1,500/-</strong>
                <span>Grooming starts at</span>
              </div>
              <div className="stat-box">
                <strong>100%</strong>
                <span>Sanitized studio</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Services Overview */}
      <section className="section">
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
      <section className="section section-tint">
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
      <section className="section">
        <div className="container">
          <div className="card" style={{ background: 'var(--brand-light)', borderColor: 'rgba(0,121,107,0.2)', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 20 }}>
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
