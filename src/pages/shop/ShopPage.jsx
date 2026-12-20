import "./shop.css";
import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, PawPrint } from 'lucide-react';
import { formatINR } from '../../api.js';

export default function ShopPage({ products, onAddToCart }) {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const highlightedProductId = searchParams.get('product') || '';

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const categories = useMemo(() => {
    const set = new Set((products || []).map((p) => p.category));
    return ['All', ...set];
  }, [products]);

  const filtered = useMemo(() => {
    return (products || []).filter((p) => {
      if (highlightedProductId && !search.trim() && selectedCategory === 'All') {
        return p.id === highlightedProductId;
      }
      const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, search, highlightedProductId]);

  return (
    <div>
      <section className="section section-tint">
        <div className="container">
          <div className="section-header" style={{ marginBottom: 22 }}>
            <span className="eyebrow">AlphaTails Shop</span>
            <h2>Pet Essentials, Nutrition & Grooming Care</h2>
            <p>Live studio inventory. Order online for delivery or in-store pickup.</p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="tabs" style={{ marginBottom: 0 }}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`tab-btn ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div style={{ position: 'relative', minWidth: 260 }}>
              <Search
                size={17}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--ink-muted)' }}
              />
              <input
                className="input"
                style={{ paddingLeft: 38 }}
                placeholder="Search products..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          {filtered.length === 0 ? (
            <p className="muted">No products match your search.</p>
          ) : (
            <div className="grid-3">
              {filtered.map((product) => {
                const img = product.image_url || product.image;
                const showMrp = Number(product.mrp) > Number(product.price);
                return (
                <div key={product.id} className="card">
                  <div className="product-image-wrap">
                    {img ? (
                      <img src={img} alt={product.name} className="product-image" />
                    ) : (
                      <PawPrint size={34} color="#00796B" opacity={0.45} />
                    )}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge badge-teal">{product.category}</span>
                      {product.badge && <span className="badge badge-confirmed">{product.badge}</span>}
                    </div>
                    <span className="muted" style={{ fontSize: '0.8rem' }}>
                      {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                    </span>
                  </div>
                  <h3>{product.name}</h3>
                  {(product.brand || product.pet_type || product.weight) && (
                    <div className="muted" style={{ fontSize: '0.8rem', marginBottom: 6 }}>
                      {[product.brand, product.pet_type, product.weight].filter(Boolean).join(' • ')}
                    </div>
                  )}
                  <p className="muted" style={{ fontSize: '0.9rem', marginBottom: 16, flex: 1 }}>
                    {product.description}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                    <div>
                      <span className="price-tag">{formatINR(product.price)}</span>
                      {showMrp && (
                        <span className="muted" style={{ fontSize: '0.82rem', textDecoration: 'line-through', marginLeft: 8 }}>
                          {formatINR(product.mrp)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={product.stock <= 0}
                      onClick={() => onAddToCart(product)}
                    >
                      <ShoppingBag size={15} />
                      {product.stock > 0 ? 'Add to Cart' : 'Sold Out'}
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
