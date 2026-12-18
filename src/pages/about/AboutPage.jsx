import "./about.css";
import { ShieldCheck, Heart, Sparkles, Award } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AboutPage() {
  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="eyebrow">About AlphaTails</span>
            <h2>Built Around Calm, Safe & Loving Pet Care</h2>
            <p>
              AlphaTails combines a modern grooming studio with a curated pet essentials store—so
              every visit keeps your pet healthy, clean, and happy.
            </p>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid-2">
          <div className="card">
            <div className="card-icon"><ShieldCheck size={22} /></div>
            <h3>Strict Hygiene & Sanitization</h3>
            <p className="muted">
              Every clipper blade, scissor, tub, and drying table is sanitized between appointments.
              We use gentle, pH-balanced and vet-recommended medicated shampoos.
            </p>
          </div>

          <div className="card">
            <div className="card-icon"><Heart size={22} /></div>
            <h3>Stress-Free Handling</h3>
            <p className="muted">
              We book dedicated time slots instead of rushing pets through cages. For anxious or
              heavily matted pets, we offer vet-supervised anesthesia-assisted grooming.
            </p>
          </div>

          <div className="card">
            <div className="card-icon"><Sparkles size={22} /></div>
            <h3>Transparent Breed-Size Pricing</h3>
            <p className="muted">
              From 4mm Puppy Cuts and Teddy Bear styling to quick nail trims and sanitary cuts,
              every price is clearly listed upfront by weight and breed size.
            </p>
          </div>

          <div className="card">
            <div className="card-icon"><Award size={22} /></div>
            <h3>Curated Store Essentials</h3>
            <p className="muted">
              Our studio stocks trusted nutrition, grooming brushes, dental chews, and accessories
              both online and in-store with real-time inventory.
            </p>
          </div>
        </div>

        <div className="container" style={{ marginTop: 36, textAlign: 'center' }}>
          <Link to="/appointment" className="btn btn-primary">
            Book Your Pet's Session
          </Link>
        </div>
      </section>
    </div>
  );
}
