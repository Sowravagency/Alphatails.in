import "./home.css";
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserRoundStethoscope, Scissors, Syringe, HouseHeart, MonitorActivity, HousePlusCenter, HousePlus,
  Bone, Fish, Watch, Donut, Star, MapPin,
  Clock, Phone, ShieldCheck, ChevronDown, CheckCircle2, PawPrint,
  ShieldPlus, BadgePercent, Sparkles, ArrowRight, Calendar
} from 'lucide-react';
import { formatINR } from '../../api.js';
import { getActiveOfferForProduct, getOfferLabel } from '../../../shared/offerPricing.js';

const QUICK_TILES = [
  { label: 'Consultation', badge: '₹499', badgeTone: 'deal', icon:UserRoundStethoscope, to: '/consultation?category=consultation' },
  { label: 'Grooming & Spa', badge: '₹599+', badgeTone: 'deal', icon: Scissors, to: '/appointment?category=services' },
  { label: 'Vaccination', badge: '₹399', badgeTone: 'price', icon: Syringe, to: '/appointment?category=vaccination' },
  { label: 'Boarding', badge: '', badgeTone: 'price', icon: HouseHeart, to: '/appointment?category=boarding' },
  { label: 'Diagnostics', badge: '1499+', badgeTone: 'price', icon: MonitorActivity, to: '/appointment?category=diagnostics' },
  { label: 'Vet at Home', badge: 'Popular', badgeTone: 'new', icon: HousePlusCenter, to: '/appointment?category=vetathome' },
  { label: 'Vaccine at Home', badge: '', badgeTone: 'deal', icon: HousePlus, to: '/appointment?category=grooming' },
  { label: 'Dog Food', badge: 'In Stock', badgeTone: 'fast', icon: Bone, to: '/shop?category=Pet%20Food&sub=Dog%20Food' },
  { label: 'Cat Food', badge: 'Shop', badgeTone: 'deal', icon: Fish, to: '/shop?category=Pet%20Food&sub=Cat%20Food' },
  { label: 'Accessories', badge: '', badgeTone: 'price', icon: Watch, to: '/shop?category=Accessories' },
  { label: 'Treats', badge: 'Yummy', badgeTone: 'new', icon: Donut, to: '/shop?category=Treats' },
  { label: 'Offers page', badge: 'Alasyam chesthe Asa Bangam', badgeTone: 'fast', icon: BadgePercent, to: '/shop?category=Offerpage' },
];

const REVIEWS = [
  {
    name: 'Ananya R.',
    pet: 'Labrador',
    text: 'We have been bringing our dog to this clinic for about a year now, and our experience has been consistently excellent. The doctor is extremely kind, patient, and always takes the time to carefully check and explain everything.',
  },
  {
    name: 'Dandu Radha Krishna',
    pet: 'Pommerian',
    text: 'My dog got fits and severe panting at nyt 1am and luckily i found alphapetz pet clinic in google and they responded very quick unlike other 24/7 pet clinics. Dr. Anudeep responded very well at that time and treated my pet and now she is fine. Thanks to their genuine care and support to the pet parents.',
  },
  {
    name: 'Suresh Kumar.',
    pet: 'Shitzu • Browny',
    text: 'My browny is diagnosed early with tick fever and treated accordingly and now he is doing fine.',
  },
];

const FAQS = [
  {
    q: 'How are grooming prices calculated for breed sizes?',
    a: 'Bathing starts at ₹499 (Small) up to ₹2799 (Extra Large). Its Depends upon the type of grooming you choose and Size of the Breed.',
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
  const activeOffers = (data?.offers || []).filter((o) => o.active !== false);
  const siteImages = settings.siteImages || {};
  const promoBanner = settings.promoBanner || {};
  const heroStudioImg = siteImages.studioRoom || '/images/studio-room.jpg';
  const heroBathImg = siteImages.dogBath || '/images/dog-bath.jpg';
  const heroVetImg = siteImages.vetPets || '/images/vet-pets.jpg';
  const bannerTarget = promoBanner.productId
    ? `/shop?product=${encodeURIComponent(promoBanner.productId)}`
    : '/shop';

  return (
    <div>
      {/* Special Offers (shown only when admin has active offers) */}
      {activeOffers.length > 0 && (
        <section className="section" style={{ paddingTop: 28, paddingBottom: 12 }}>
          <div className="container">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Sparkles size={20} color="#00796B" />
              <h3 style={{ fontSize: '1.25rem' }}>Special Offers</h3>
            </div>
            <div className="grid-3" style={{ gap: 16 }}>
              {activeOffers.map((offer) => {
                const attachedProducts = (data?.products || []).filter((p) =>
                  Array.isArray(offer.productIds) && offer.productIds.includes(p.id)
                );
                const label = getOfferLabel(offer);
                const claimTo = attachedProducts.length === 1
                  ? `/shop?product=${encodeURIComponent(attachedProducts[0].id)}`
                  : (offer.targetLink || '/shop');
                return (
                <div
                  key={offer.id}
                  className="card"
                  style={{
                    borderColor: 'rgba(0,121,107,0.35)',
                    background: 'linear-gradient(135deg, #ffffff 0%, #e6faf8 100%)',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-teal">{offer.badge || 'Special Offer'}</span>
                    {label && (
                      <strong style={{ color: '#00796B', fontSize: '0.95rem' }}>{label}</strong>
                    )}
                  </div>
                  <h4 style={{ fontSize: '1.05rem', color: '#023047' }}>{offer.title}</h4>
                  {offer.description && (
                    <p className="muted" style={{ fontSize: '0.88rem' }}>{offer.description}</p>
                  )}
                  {attachedProducts.length > 0 && (
                    <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
                      {attachedProducts.slice(0, 3).map((prod) => {
                        const match = getActiveOfferForProduct(prod, [offer]);
                        const pImg = prod.image_url || prod.image;
                        return (
                          <Link
                            key={prod.id}
                            to={`/shop?product=${encodeURIComponent(prod.id)}`}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                              padding: '6px 8px',
                              borderRadius: 10,
                              background: 'rgba(255,255,255,0.85)',
                              border: '1px solid rgba(2,48,71,0.08)',
                              fontSize: '0.82rem',
                            }}
                          >
                            {pImg && (
                              <img src={pImg} alt={prod.name} style={{ width: 32, height: 32, objectFit: 'cover', borderRadius: 6 }} />
                            )}
                            <span style={{ flex: 1, fontWeight: 600, color: '#023047' }}>{prod.name}</span>
                            <span style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                              <strong style={{ color: '#00796B' }}>{formatINR(match ? match.finalPrice : prod.price)}</strong>
                              {match && match.finalPrice < prod.price && (
                                <span className="muted" style={{ textDecoration: 'line-through', marginLeft: 5, fontSize: '0.75rem' }}>
                                  {formatINR(prod.price)}
                                </span>
                              )}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 6, flexWrap: 'wrap' }}>
                    {offer.couponCode ? (
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, background: '#123b36', color: '#fff', padding: '4px 10px', borderRadius: 8, letterSpacing: '0.04em' }}>
                        CODE: {offer.couponCode}
                      </span>
                    ) : <span />}
                    <Link to={claimTo} className="btn btn-primary btn-sm">
                      Claim <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* 1. Split Bento Hero */}
      <section className="vetic-hero">
        <div className="container vetic-hero-grid">
          <div className="quick-grid-card">
  <div className="our-service-header">
    <span className="our-service-kicker">AlphaTails Care Menu</span>
    <h2 className="our-service-heading">Our Service</h2>
    <p className="our-service-subtext">
Personalized, compassionate care for every paw, whisker, and tail. With dedicated one-on-one attention from a single experienced doctor, your furry family members receive consistent, trusted treatment at every visit.
    </p>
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
                <img src={heroStudioImg} alt="AlphaTails modern pet care studio" />
              </div>
              <div className="bento-photo">
                <img src={heroBathImg} alt="Happy golden retriever getting a gentle bath" />
              </div>
            </div>
            <div className="bento-photo bento-photo-wide">
              <img src={heroVetImg} alt="AlphaTails groomer with golden retriever and cat" />
              <div className="bento-overlay">
                <div>
                  <h2>Everything Your Pet Needs, Under One Roof</h2>
                  <p>Live slot booking, breed-size pricing & curated pet essentials.</p>
                </div>
                <Link to="/consultation" className="btn btn-primary btn-sm">
                  <Calendar size={15} /> Doctor Appointment
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Admin-Controlled Image-Only Offer / Advertising Banner */}
      {promoBanner.enabled && promoBanner.image && (
        <section className="promo-banner-section">
          <div className="container">
            <Link to={bannerTarget} className="promo-banner-link" aria-label="View featured offer">
              <img src={promoBanner.image} alt="Special offer" />
            </Link>
          </div>
        </section>
      )}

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
      
      {/* 3. Core Services "Under One Roof" (hidden) */}
      {/*
      <section className="section section-tint">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Services Under One Roof</span>
            <h2>Complete Bathing, Hygiene & Full Grooming</h2>
            <p>Pick the care package that fits your pet, then choose your preferred time slot online.</p>
          </div>

          <div className="grid-3">
            {(data?.categories || []).map((cat, idx) => {
              const catImages = {
                bathing: siteImages.catBathing || '/images/dog-bath.jpg',
                'nails-sanitary': siteImages.catNailsSanitary || '/images/studio-room.jpg',
                grooming: siteImages.catGrooming || '/images/vet-pets.jpg',
              };
              const imgSrc =
                cat.image ||
                catImages[cat.id] ||
                (idx % 3 === 0 ? heroBathImg : idx % 3 === 1 ? heroStudioImg : heroVetImg);
              return (
                <Link key={cat.id} to={`/appointment?category=${cat.id}`} className="card service-simple-card">
                  <div className="service-simple-img">
                    <img src={imgSrc} alt={cat.name} />
                  </div>
                  <h3 className="service-simple-title">{cat.name}</h3>
                </Link>
              );
            })}
          </div>

          <div style={{ textAlign: 'center', marginTop: 28 }}>
            <Link to="/appointment" className="btn btn-primary">
              Book Appointment <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
      */}

      {/* 4. Interactive Grooming Price Guide * (hidden) /}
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
                <span>
                  <Phone size={16} />{' '}
                  <a href={`tel:${(settings.phone && settings.phone !== '+91 98765 43210' ? settings.phone : '+91 73960 54974').replace(/\s+/g, '')}`}>
                    {settings.phone && settings.phone !== '+91 98765 43210' ? settings.phone : '+91 73960 54974'}
                  </a>
                </span>
                <span><ShieldCheck size={16} /> Vet-Supervised Care Available</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link to="/consultation" className="btn btn-primary">
                <Calendar size={17} /> Doctor Appointment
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
