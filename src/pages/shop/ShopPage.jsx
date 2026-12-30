import "./shop.css";
import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, PawPrint } from 'lucide-react';
import { formatINR } from '../../api.js';
import { getActiveOfferForProduct, getOfferLabel } from '../../../shared/offerPricing.js';

// AlphaTails Shop Category & Sub-Category Hierarchy
const SHOP_CATEGORIES = [
  {
    name: 'Pet Food',
    subCategories: [
      { name: 'Dog Food', children: ['Dry Food', 'Wet Food', 'Treats', 'Vet Diet'] },
      { name: 'Cat Food', children: ['Dry Food', 'Wet Food', 'Treats', 'Vet Diet'] },
      { name: 'Exotic Food', children: ['Birds', 'Fish', 'Tortoise'] },
    ],
  },
  {
    name: 'Accessories',
    subCategories: [
      { name: 'Collars' },
      { name: 'Leashes' },
      { name: 'Ropes' },
      { name: 'Chains' },
      { name: 'E-Collars' },
      { name: 'Muzzle/Mouth Guard' },
      { name: 'Bells/Name Tags' },
      { name: 'Dog Shoes & Socks' },
      { name: 'Training & Outdoor' },
      { name: 'Bowls' },
    ],
  },
  {
    name: 'Cosmetics',
    subCategories: [
      { name: 'Diapers' },
      { name: 'Wet Wipes' },
      { name: 'Training Pads' },
      { name: 'Powder' },
      { name: 'Dog Shampoos' },
      { name: 'Cat Shampoos' },
      { name: 'Oral Care' },
      { name: 'Pet Perfumes' },
    ],
  },
  {
    name: 'Rawhide Bones & Biscuits',
    subCategories: [
      { name: 'Chew Bones' },
      { name: 'Munchies' },
      { name: 'Biscuits' },
      { name: 'Rawhide Treats' },
    ],
  },
  {
    name: 'Toys',
    subCategories: [
      { name: 'Cat Toys' },
      { name: 'Dog Toys' },
    ],
  },
  {
    name: 'Cat Accessories',
    subCategories: [
      { name: 'Cat Litter' },
      { name: 'Cat Leash & Collars' },
      { name: 'Cat Litter Accessories' },
    ],
  },
  { name: 'Bedding', subCategories: [] },
  { name: 'Cages & Carriers', subCategories: [] },
];

function norm(val) {
  return String(val || '').toLowerCase().trim();
}

function getKeywords(label) {
  const s = norm(label);
  const map = {
    'muzzle/mouth guard': ['muzzle', 'mouth guard'],
    'bells/name tags': ['bell', 'name tag'],
    'dog shoes & socks': ['shoe', 'sock', 'boot'],
    'training & outdoor': ['training', 'outdoor', 'harness'],
    'dog shampoos': ['shampoo'],
    'cat shampoos': ['shampoo'],
    'rawhide bones & biscuits': ['rawhide', 'chew bone', 'munchie', 'biscuit'],
    'rawhide treats': ['rawhide'],
    'cat litter accessories': ['litter scoop', 'litter box', 'litter tray', 'litter mat', 'litter accessor'],
    'cat leash & collars': ['leash', 'collar'],
    'cages & carriers': ['cage', 'carrier', 'crate'],
  };
  return map[s] || [s];
}

function matchesCategory(product, categoryName) {
  const cat = norm(product.category);
  const pet = norm(product.pet_type);
  const text = norm(`${product.name} ${product.description} ${product.category} ${product.badge}`);
  const target = norm(categoryName);

  if (target === 'pet food') {
    return (
      cat === 'pet food' ||
      cat === 'nutrition' ||
      cat === 'treats' ||
      text.includes('kibble') ||
      text.includes('dog food') ||
      text.includes('cat food') ||
      text.includes('exotic food') ||
      text.includes('dry food') ||
      text.includes('wet food') ||
      text.includes('vet diet')
    );
  }
  if (target === 'accessories') {
    return cat === 'accessories' || cat === 'grooming tools';
  }
  if (target === 'cosmetics') {
    return cat === 'cosmetics' || cat === 'bath & care';
  }
  if (target === 'rawhide bones & biscuits') {
    return cat.includes('rawhide') || cat.includes('biscuit') || getKeywords(target).some((kw) => text.includes(kw));
  }
  if (target === 'cat accessories') {
    return cat === 'cat accessories' || (pet.includes('cat') && (cat.includes('accessor') || text.includes('litter')));
  }
  return cat === target || text.includes(target);
}

function matchesSubCategory(product, categoryName, subName) {
  if (subName === 'All') return true;
  const cat = norm(product.category);
  const pet = norm(product.pet_type);
  const text = norm(`${product.name} ${product.description} ${product.category}`);
  const sub = norm(subName);

  if (norm(categoryName) === 'pet food') {
    if (sub === 'dog food') return pet.includes('dog') || pet.includes('all') || cat.includes('dog') || text.includes('dog');
    if (sub === 'cat food') return pet.includes('cat') || pet.includes('all') || cat.includes('cat') || text.includes('cat');
    if (sub === 'exotic food') return pet.includes('exotic') || pet.includes('bird') || pet.includes('fish') || pet.includes('tortoise') || text.includes('exotic') || text.includes('bird') || text.includes('fish') || text.includes('tortoise');
  }
  if (sub === 'dog shampoos') return (pet.includes('dog') || pet.includes('all') || text.includes('dog')) && text.includes('shampoo');
  if (sub === 'cat shampoos') return (pet.includes('cat') || pet.includes('all') || text.includes('cat')) && text.includes('shampoo');
  if (sub === 'dog toys') return (pet.includes('dog') || pet.includes('all') || text.includes('dog')) && (cat.includes('toy') || text.includes('toy') || text.includes('bone'));
  if (sub === 'cat toys') return (pet.includes('cat') || pet.includes('all') || text.includes('cat')) && (cat.includes('toy') || text.includes('toy'));

  return getKeywords(subName).some((kw) => text.includes(kw));
}

function matchesChildFilter(product, childName) {
  if (childName === 'All') return true;
  const text = norm(`${product.name} ${product.description} ${product.category} ${product.pet_type}`);
  const c = norm(childName);
  if (c === 'dry food') return text.includes('dry') || text.includes('kibble');
  if (c === 'wet food') return text.includes('wet') || text.includes('gravy') || text.includes('pouch') || text.includes('can');
  if (c === 'treats') return text.includes('treat');
  if (c === 'vet diet') return text.includes('vet') || text.includes('prescription') || text.includes('clinical');
  if (c === 'birds') return text.includes('bird') || text.includes('seed') || text.includes('parrot');
  if (c === 'fish') return text.includes('fish') || text.includes('pellet') || text.includes('flake');
  if (c === 'tortoise') return text.includes('tortoise') || text.includes('turtle');
  return text.includes(c);
}

export default function ShopPage({ products, offers = [], onAddToCart }) {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedSubCategory, setSelectedSubCategory] = useState('All');
  const [selectedChild, setSelectedChild] = useState('All');
  const highlightedProductId = searchParams.get('product') || '';

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const activeCategoryObj = useMemo(
    () => SHOP_CATEGORIES.find((c) => c.name === selectedCategory) || null,
    [selectedCategory]
  );

  const activeSubObj = useMemo(
    () => activeCategoryObj?.subCategories.find((s) => s.name === selectedSubCategory) || null,
    [activeCategoryObj, selectedSubCategory]
  );

  const filtered = useMemo(() => {
    return (products || []).filter((p) => {
      if (highlightedProductId && !search.trim() && selectedCategory === 'All') {
        return p.id === highlightedProductId;
      }
      const matchesCat =
        selectedCategory === 'All'
          ? true
          : matchesCategory(p, selectedCategory) &&
            matchesSubCategory(p, selectedCategory, selectedSubCategory) &&
            matchesChildFilter(p, selectedChild);
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [products, selectedCategory, selectedSubCategory, selectedChild, search, highlightedProductId]);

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
              <button
                type="button"
                className={`tab-btn ${selectedCategory === 'All' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedCategory('All');
                  setSelectedSubCategory('All');
                  setSelectedChild('All');
                }}
              >
                All
              </button>
              {SHOP_CATEGORIES.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  className={`tab-btn ${selectedCategory === cat.name ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    setSelectedSubCategory('All');
                    setSelectedChild('All');
                  }}
                >
                  {cat.name}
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

          {activeCategoryObj && activeCategoryObj.subCategories.length > 0 && (
            <div className="size-pills" style={{ marginTop: 14 }}>
              <button
                type="button"
                className={`pill-btn ${selectedSubCategory === 'All' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedSubCategory('All');
                  setSelectedChild('All');
                }}
              >
                All {activeCategoryObj.name}
              </button>
              {activeCategoryObj.subCategories.map((sub) => (
                <button
                  key={sub.name}
                  type="button"
                  className={`pill-btn ${selectedSubCategory === sub.name ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedSubCategory(sub.name);
                    setSelectedChild('All');
                  }}
                >
                  {sub.name}
                </button>
              ))}
            </div>
          )}

          {activeSubObj?.children && activeSubObj.children.length > 0 && (
            <div className="size-pills" style={{ marginTop: 10 }}>
              <button
                type="button"
                className={`pill-btn ${selectedChild === 'All' ? 'active' : ''}`}
                onClick={() => setSelectedChild('All')}
              >
                All {activeSubObj.name}
              </button>
              {activeSubObj.children.map((child) => (
                <button
                  key={child}
                  type="button"
                  className={`pill-btn ${selectedChild === child ? 'active' : ''}`}
                  onClick={() => setSelectedChild(child)}
                >
                  {child}
                </button>
              ))}
            </div>
          )}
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
                const offerMatch = getActiveOfferForProduct(product, offers);
                const displayPrice = offerMatch ? offerMatch.finalPrice : product.price;
                const strikePrice = offerMatch
                  ? product.price
                  : Number(product.mrp) > Number(product.price)
                    ? product.mrp
                    : 0;
                const cartProduct = offerMatch
                  ? { ...product, price: offerMatch.finalPrice, originalPrice: product.price }
                  : product;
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
                      {offerMatch ? (
                        <span className="badge badge-pending">{getOfferLabel(offerMatch.offer) || 'Special Offer'}</span>
                      ) : product.badge ? (
                        <span className="badge badge-confirmed">{product.badge}</span>
                      ) : null}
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
                      <span className="price-tag">{formatINR(displayPrice)}</span>
                      {strikePrice > displayPrice && (
                        <span className="muted" style={{ fontSize: '0.82rem', textDecoration: 'line-through', marginLeft: 8 }}>
                          {formatINR(strikePrice)}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={product.stock <= 0}
                      onClick={() => onAddToCart(cartProduct)}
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
