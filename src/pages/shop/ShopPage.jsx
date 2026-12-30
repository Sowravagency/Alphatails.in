import "./shop.css";
import { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, ShoppingBag, PawPrint, ChevronDown, ChevronRight, SlidersHorizontal, X } from 'lucide-react';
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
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

  const hasActiveFilter = selectedCategory !== 'All' || search.trim() !== '' || Boolean(highlightedProductId);

  function resetFilters() {
    setSelectedCategory('All');
    setSelectedSubCategory('All');
    setSelectedChild('All');
    setSearch('');
  }

  return (
    <div className="shop-page">
      <section className="shop-hero">
        <div className="container">
          <div className="shop-hero-top">
            <div>
              <span className="eyebrow">AlphaTails Shop</span>
              <h2 className="shop-hero-title">Pet Essentials, Nutrition & Care</h2>
              <p className="shop-hero-sub">Simple browsing, live inventory, fast doorstep delivery or pickup.</p>
            </div>

            <div className="shop-search-wrap">
              <Search size={17} className="shop-search-icon" />
              <input
                className="shop-search-input"
                placeholder="Search food, toys, shampoo..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="shop-main">
        <div className="container">
          <button
            type="button"
            className="shop-mobile-filter-btn"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            {mobileFiltersOpen ? <X size={16} /> : <SlidersHorizontal size={16} />}
            <span>{mobileFiltersOpen ? 'Hide Categories' : 'Browse Categories'}</span>
          </button>

          <div className="shop-layout">
            {/* Left Category Sidebar */}
            <aside className={`shop-sidebar ${mobileFiltersOpen ? 'open' : ''}`} aria-label="Shop categories">
              <div className="shop-sidebar-head">
                <strong>Categories</strong>
                {hasActiveFilter && (
                  <button type="button" className="shop-reset-btn" onClick={resetFilters}>
                    Reset
                  </button>
                )}
              </div>

              <div className="shop-sidebar-list">
                <button
                  type="button"
                  className={`shop-side-cat-btn ${selectedCategory === 'All' ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedCategory('All');
                    setSelectedSubCategory('All');
                    setSelectedChild('All');
                    setMobileFiltersOpen(false);
                  }}
                >
                  <span>All Products</span>
                </button>

                {SHOP_CATEGORIES.map((cat) => {
                  const isActiveCat = selectedCategory === cat.name;
                  const hasSubs = cat.subCategories.length > 0;
                  return (
                    <div key={cat.name}>
                      <button
                        type="button"
                        className={`shop-side-cat-btn ${isActiveCat ? 'active' : ''}`}
                        onClick={() => {
                          if (isActiveCat && hasSubs) {
                            setSelectedCategory('All');
                            setSelectedSubCategory('All');
                            setSelectedChild('All');
                          } else {
                            setSelectedCategory(cat.name);
                            setSelectedSubCategory('All');
                            setSelectedChild('All');
                            if (!hasSubs) setMobileFiltersOpen(false);
                          }
                        }}
                      >
                        <span>{cat.name}</span>
                        {hasSubs && (isActiveCat ? <ChevronDown size={15} /> : <ChevronRight size={15} />)}
                      </button>

                      {isActiveCat && hasSubs && (
                        <div className="shop-side-sublist">
                          <button
                            type="button"
                            className={`shop-side-sub-btn ${selectedSubCategory === 'All' ? 'active' : ''}`}
                            onClick={() => {
                              setSelectedSubCategory('All');
                              setSelectedChild('All');
                              setMobileFiltersOpen(false);
                            }}
                          >
                            All {cat.name}
                          </button>

                          {cat.subCategories.map((sub) => {
                            const isActiveSub = selectedSubCategory === sub.name;
                            const hasChildren = Array.isArray(sub.children) && sub.children.length > 0;
                            return (
                              <div key={sub.name}>
                                <button
                                  type="button"
                                  className={`shop-side-sub-btn ${isActiveSub ? 'active' : ''}`}
                                  onClick={() => {
                                    setSelectedSubCategory(sub.name);
                                    setSelectedChild('All');
                                    if (!hasChildren) setMobileFiltersOpen(false);
                                  }}
                                >
                                  <span>{sub.name}</span>
                                  {hasChildren && (isActiveSub ? <ChevronDown size={13} /> : <ChevronRight size={13} />)}
                                </button>

                                {isActiveSub && hasChildren && (
                                  <div className="shop-side-childlist">
                                    <button
                                      type="button"
                                      className={`shop-side-child-btn ${selectedChild === 'All' ? 'active' : ''}`}
                                      onClick={() => {
                                        setSelectedChild('All');
                                        setMobileFiltersOpen(false);
                                      }}
                                    >
                                      All
                                    </button>
                                    {sub.children.map((child) => (
                                      <button
                                        key={child}
                                        type="button"
                                        className={`shop-side-child-btn ${selectedChild === child ? 'active' : ''}`}
                                        onClick={() => {
                                          setSelectedChild(child);
                                          setMobileFiltersOpen(false);
                                        }}
                                      >
                                        {child}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Right Product Area */}
            <div>
              <div className="shop-meta-row">
                <span>
                  Showing <strong>{filtered.length}</strong> product{filtered.length === 1 ? '' : 's'}
                  {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
                  {selectedSubCategory !== 'All' ? ` › ${selectedSubCategory}` : ''}
                  {selectedChild !== 'All' ? ` › ${selectedChild}` : ''}
                </span>
                {hasActiveFilter && (
                  <button type="button" className="shop-reset-btn" onClick={resetFilters}>
                    Clear filters
                  </button>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="shop-empty">
                  <PawPrint size={34} color="#00796B" opacity={0.5} style={{ marginBottom: 10 }} />
                  <h3 style={{ color: '#123b36', marginBottom: 4 }}>No products found here yet</h3>
                  <p style={{ margin: '0 0 14px', fontSize: '0.9rem' }}>Try another category or clear your search.</p>
                  {hasActiveFilter && (
                    <button type="button" className="shop-add-btn" onClick={resetFilters}>
                      View All Products
                    </button>
                  )}
                </div>
              ) : (
                <div className="shop-grid">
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
                      <article key={product.id} className="shop-card">
                        <div className="shop-card-media">
                          {img ? (
                            <img src={img} alt={product.name} />
                          ) : (
                            <PawPrint size={36} color="#00796B" opacity={0.4} />
                          )}
                          {offerMatch ? (
                            <span className="shop-card-badge offer">{getOfferLabel(offerMatch.offer) || 'Offer'}</span>
                          ) : product.badge ? (
                            <span className="shop-card-badge">{product.badge}</span>
                          ) : null}
                          {product.stock <= 0 && (
                            <div className="shop-card-stock-out">Out of Stock</div>
                          )}
                        </div>

                        <div className="shop-card-body">
                          <div className="shop-card-meta">
                            <span>{product.category}</span>
                            <span className="shop-card-stock">
                              {product.stock > 0 ? `${product.stock} left` : 'Sold out'}
                            </span>
                          </div>
                          <h3 className="shop-card-title">{product.name}</h3>
                          {(product.brand || product.pet_type || product.weight) && (
                            <div className="shop-card-info">
                              {[product.brand, product.pet_type, product.weight].filter(Boolean).join(' • ')}
                            </div>
                          )}
                          <p className="shop-card-desc">{product.description}</p>
                          <div className="shop-card-footer">
                            <div className="shop-price-group">
                              <span className="shop-price">{formatINR(displayPrice)}</span>
                              {strikePrice > displayPrice && (
                                <span className="shop-mrp">{formatINR(strikePrice)}</span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="shop-add-btn"
                              disabled={product.stock <= 0}
                              onClick={() => onAddToCart(cartProduct)}
                            >
                              <ShoppingBag size={14} />
                              {product.stock > 0 ? 'Add' : 'Sold'}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
