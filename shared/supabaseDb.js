// Lightweight Supabase PostgREST adapter for Cloudflare Workers & Node.js
// Zero external dependencies (uses native fetch).
// Uses SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY strictly on the server.

export function hasSupabaseConfig(env) {
  return Boolean(env?.SUPABASE_URL && env?.SUPABASE_SERVICE_ROLE_KEY);
}

async function sbFetch(env, path, options = {}) {
  const base = String(env.SUPABASE_URL).replace(/\/+$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const res = await fetch(`${base}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase error (${res.status}) on ${path}: ${errText}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function upsertTable(env, table, rows, conflictCol = 'id') {
  if (!rows || rows.length === 0) return;
  await sbFetch(env, `${table}?on_conflict=${encodeURIComponent(conflictCol)}`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(rows),
  });
}

async function deleteMissing(env, table, idCol, keepIds) {
  const existing = (await sbFetch(env, `${table}?select=${encodeURIComponent(idCol)}`)) || [];
  const keepSet = new Set(keepIds);
  const toDelete = existing.map((r) => r[idCol]).filter((id) => !keepSet.has(id));
  for (const id of toDelete) {
    await sbFetch(env, `${table}?${encodeURIComponent(idCol)}=eq.${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }
}

export async function readSupabaseDB(env) {
  const [
    settingsRows,
    usersRows,
    sessionsRows,
    categoriesRows,
    servicesRows,
    scheduleRows,
    productsRows,
    couponsRows,
    offersRows,
    ordersRows,
    bookingsRows,
    messagesRows,
  ] = await Promise.all([
    sbFetch(env, 'settings?id=eq.default&limit=1'),
    sbFetch(env, 'users?order=created_at.desc'),
    sbFetch(env, 'sessions'),
    sbFetch(env, 'categories?order=sort_order.asc'),
    sbFetch(env, 'services'),
    sbFetch(env, 'schedule?id=eq.default&limit=1'),
    sbFetch(env, 'products?order=created_at.desc'),
    sbFetch(env, 'coupons?order=created_at.desc'),
    sbFetch(env, 'offers?order=created_at.desc'),
    sbFetch(env, 'orders?order=created_at.desc'),
    sbFetch(env, 'bookings?order=created_at.desc'),
    sbFetch(env, 'messages?order=created_at.desc'),
  ]);

  const s = settingsRows?.[0] || {};
  const sch = scheduleRows?.[0] || {};

  const sessions = {};
  for (const row of sessionsRows || []) {
    sessions[row.token] = row.user_id;
  }

  return {
    settings: {
      storeName: s.store_name || 'AlphaTails',
      tagline: s.tagline || 'Pet Care, Grooming & Essentials',
      phone: s.phone || '+91 73960 54974',
      email: s.email || 'alphatails.support@gmail.com',
      address: s.address || '18-2-268/12, Abbanna Colony Rd, opp. sonovision, Korlagunta, Tirupati, Andhra Pradesh 517501',
      adminEmail: s.admin_email || 'alphatails.support@gmail.com',
      adminPin: s.admin_pin || '1234',
      codMaxDistanceKm: Number.isFinite(Number(s.promo_banner?.codMaxDistanceKm)) && Number(s.promo_banner.codMaxDistanceKm) > 0
        ? Number(s.promo_banner.codMaxDistanceKm)
        : 30,
      shopCategories: Array.isArray(s.promo_banner?.shopCategories) && s.promo_banner.shopCategories.length > 0
        ? s.promo_banner.shopCategories
        : null,
      siteImages: s.site_images || {},
      promoBanner: s.promo_banner || { enabled: false, image: '', productId: '' },
    },
    users: (usersRows || []).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      passwordHash: u.password_hash,
      createdAt: u.created_at,
    })),
    sessions,
    categories: (categoriesRows || []).map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description || '',
      image: c.image || '',
      order: c.sort_order ?? 1,
      subCategories: Array.isArray(c.sub_categories) ? c.sub_categories : [],
    })),
    services: (servicesRows || []).map((sv) => ({
      id: sv.id,
      categoryId: sv.category_id,
      subCategoryId: sv.sub_category_id || '',
      name: sv.name,
      description: sv.description || '',
      pricingType: sv.pricing_type || 'sized',
      prices: sv.prices || {},
      durationMinutes: Number(sv.duration_minutes) || 60,
      active: sv.active !== false,
    })),
    schedule: {
      timeSlots: Array.isArray(sch.time_slots) ? sch.time_slots : ['09:30 AM', '11:00 AM', '12:30 PM', '02:30 PM', '04:00 PM', '05:30 PM'],
      blockedDates: Array.isArray(sch.blocked_dates) ? sch.blocked_dates : [],
      blockedSlots: sch.blocked_slots && typeof sch.blocked_slots === 'object' ? sch.blocked_slots : {},
    },
    products: (productsRows || []).map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category || 'General',
      pet_type: p.pet_type || '',
      weight: p.weight || '',
      mfd_date: p.mfd_date || '',
      exp_date: p.exp_date || '',
      price: Number(p.price) || 0,
      mrp: Number(p.mrp) || 0,
      stock: Number(p.stock) || 0,
      badge: p.badge || '',
      brand: p.brand || '',
      description: p.description || '',
      image_url: p.image_url || p.image || '',
      image: p.image || p.image_url || '',
      active: p.active !== false,
    })),
    coupons: (couponsRows || []).map((c) => {
      const [rawType, rawScope] = String(c.discount_type || 'percent').split(':');
      return {
        id: c.id,
        code: c.code,
        discountType: rawType === 'flat' ? 'flat' : 'percent',
        appliesTo: rawScope === 'shop' || rawScope === 'services' ? rawScope : 'both',
        discountValue: Number(c.discount_value) || 0,
        minOrderAmount: Number(c.min_order_amount) || 0,
        maxDiscount: Number(c.max_discount) || 0,
        expiryDate: c.expiry_date || '',
        active: c.active !== false,
        usageCount: Number(c.usage_count) || 0,
        createdAt: c.created_at,
      };
    }),
    offers: (offersRows || []).map((o) => ({
      id: o.id,
      title: o.title,
      description: o.description || '',
      badge: o.badge || 'Special Offer',
      discountText: o.discount_text || '',
      discountType: o.discount_type || 'percent',
      discountValue: Number(o.discount_value) || 0,
      productIds: Array.isArray(o.product_ids) ? o.product_ids : [],
      couponCode: o.coupon_code || '',
      targetLink: o.target_link || '/shop',
      validUntil: o.valid_until || '',
      active: o.active !== false,
      createdAt: o.created_at,
    })),
    orders: (ordersRows || []).map((o) => ({
      id: o.id,
      source: o.source || 'online',
      userId: o.user_id || null,
      customerName: o.customer_name,
      phone: o.phone || '',
      email: o.email || '',
      address: o.address || '',
      deliveryCoords: o.delivery_coords || null,
      deliveryDistanceKm: o.delivery_distance_km != null ? Number(o.delivery_distance_km) : null,
      deliveryFee: Number(o.delivery_fee) || 0,
      items: Array.isArray(o.items) ? o.items : [],
      subtotal: Number(o.subtotal) || 0,
      couponCode: o.coupon_code || '',
      discountAmount: Number(o.discount_amount) || 0,
      total: Number(o.total) || 0,
      paymentMethod: o.payment_method || '',
      status: o.status || 'pending',
      createdAt: o.created_at,
    })),
    bookings: (bookingsRows || []).map((b) => ({
      id: b.id,
      userId: b.user_id || null,
      customerName: b.customer_name,
      phone: b.phone || '',
      email: b.email || '',
      petName: b.pet_name,
      petBreed: b.pet_breed || '',
      serviceId: b.service_id,
      serviceName: b.service_name,
      categoryName: b.category_name || '',
      size: b.size || '',
      price: Number(b.price) || 0,
      date: b.date,
      timeSlot: b.time_slot,
      notes: b.notes || '',
      status: b.status || 'pending',
      createdAt: b.created_at,
    })),
    messages: (messagesRows || []).map((m) => ({
      id: m.id,
      name: m.name,
      phone: m.phone || '',
      email: m.email || '',
      message: m.message,
      createdAt: m.created_at,
    })),
  };
}

export async function getRateLimit(env, key) {
  const rows = await sbFetch(env, `rate_limits?key=eq.${encodeURIComponent(key)}&limit=1`);
  if (!rows?.[0]) return null;
  return { count: Number(rows[0].count) || 0, firstAt: Number(rows[0].first_at) || 0 };
}

export async function setRateLimit(env, key, record) {
  await upsertTable(
    env,
    'rate_limits',
    [{ key, count: Number(record.count) || 1, first_at: Number(record.firstAt) || Date.now() }],
    'key'
  );
}

export async function deleteRateLimit(env, key) {
  await sbFetch(env, `rate_limits?key=eq.${encodeURIComponent(key)}`, { method: 'DELETE' });
}

export async function writeSupabaseDB(env, db) {
  const settingsRow = [{
    id: 'default',
    store_name: db.settings.storeName || 'AlphaTails',
    tagline: db.settings.tagline || '',
    phone: db.settings.phone || '+91 73960 54974',
    email: db.settings.email || 'alphatails.support@gmail.com',
    address: db.settings.address || '',
    admin_email: db.settings.adminEmail || 'alphatails.support@gmail.com',
    admin_pin: db.settings.adminPin || '1234',
    site_images: db.settings.siteImages || {},
    promo_banner: {
      ...(db.settings.promoBanner || { enabled: false, image: '', productId: '' }),
      codMaxDistanceKm: Number.isFinite(Number(db.settings.codMaxDistanceKm)) && Number(db.settings.codMaxDistanceKm) > 0
        ? Number(db.settings.codMaxDistanceKm)
        : 30,
      ...(Array.isArray(db.settings.shopCategories) && db.settings.shopCategories.length > 0
        ? { shopCategories: db.settings.shopCategories }
        : {}),
    },
    updated_at: new Date().toISOString(),
  }];

  const userRows = (db.users || []).map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    password_hash: u.passwordHash,
    created_at: u.createdAt || new Date().toISOString(),
  }));

  const sessionRows = Object.entries(db.sessions || {}).map(([token, user_id]) => ({
    token,
    user_id,
  }));

  const categoryRows = (db.categories || []).map((c, idx) => ({
    id: c.id,
    name: c.name,
    description: c.description || '',
    image: c.image || '',
    sort_order: Number(c.order ?? idx + 1),
    sub_categories: Array.isArray(c.subCategories) ? c.subCategories : [],
  }));

  const serviceRows = (db.services || []).map((s) => ({
    id: s.id,
    category_id: s.categoryId,
    sub_category_id: s.subCategoryId || '',
    name: s.name,
    description: s.description || '',
    pricing_type: s.pricingType || 'sized',
    prices: s.prices || {},
    duration_minutes: Number(s.durationMinutes) || 60,
    active: s.active !== false,
  }));

  const scheduleRow = [{
    id: 'default',
    time_slots: db.schedule?.timeSlots || [],
    blocked_dates: db.schedule?.blockedDates || [],
    blocked_slots: db.schedule?.blockedSlots || {},
  }];

  const productRows = (db.products || []).map((p) => ({
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.category || 'General',
    pet_type: p.pet_type || '',
    weight: p.weight || '',
    mfd_date: p.mfd_date || '',
    exp_date: p.exp_date || '',
    price: Number(p.price) || 0,
    mrp: Number(p.mrp) || 0,
    stock: Number(p.stock) || 0,
    badge: p.badge || '',
    brand: p.brand || '',
    description: p.description || '',
    image_url: p.image_url || p.image || '',
    image: p.image || p.image_url || '',
    active: p.active !== false,
  }));

  const couponRows = (db.coupons || []).map((c) => {
    const baseType = c.discountType === 'flat' ? 'flat' : 'percent';
    const scope = c.appliesTo === 'shop' || c.appliesTo === 'services' ? c.appliesTo : 'both';
    return {
      id: c.id,
      code: c.code,
      discount_type: scope === 'both' ? baseType : `${baseType}:${scope}`,
      discount_value: Number(c.discountValue) || 0,
      min_order_amount: Number(c.minOrderAmount) || 0,
      max_discount: Number(c.maxDiscount) || 0,
      expiry_date: c.expiryDate || '',
      active: c.active !== false,
      usage_count: Number(c.usageCount) || 0,
      created_at: c.createdAt || new Date().toISOString(),
    };
  });

  const offerRows = (db.offers || []).map((o) => ({
    id: o.id,
    title: o.title,
    description: o.description || '',
    badge: o.badge || 'Special Offer',
    discount_text: o.discountText || '',
    discount_type: o.discountType || 'percent',
    discount_value: Number(o.discountValue) || 0,
    product_ids: Array.isArray(o.productIds) ? o.productIds : [],
    coupon_code: o.couponCode || '',
    target_link: o.targetLink || '/shop',
    valid_until: o.validUntil || '',
    active: o.active !== false,
    created_at: o.createdAt || new Date().toISOString(),
  }));

  const orderRows = (db.orders || []).map((o) => ({
    id: o.id,
    source: o.source || 'online',
    user_id: o.userId || null,
    customer_name: o.customerName,
    phone: o.phone || '',
    email: o.email || '',
    address: o.address || '',
    delivery_coords: o.deliveryCoords || null,
    delivery_distance_km: o.deliveryDistanceKm ?? null,
    delivery_fee: Number(o.deliveryFee) || 0,
    items: Array.isArray(o.items) ? o.items : [],
    subtotal: Number(o.subtotal) || 0,
    coupon_code: o.couponCode || '',
    discount_amount: Number(o.discountAmount) || 0,
    total: Number(o.total) || 0,
    payment_method: o.paymentMethod || '',
    status: o.status || 'pending',
    created_at: o.createdAt || new Date().toISOString(),
  }));

  const bookingRows = (db.bookings || []).map((b) => ({
    id: b.id,
    user_id: b.userId || null,
    customer_name: b.customerName,
    phone: b.phone || '',
    email: b.email || '',
    pet_name: b.petName,
    pet_breed: b.petBreed || '',
    service_id: b.serviceId,
    service_name: b.serviceName,
    category_name: b.categoryName || '',
    size: b.size || '',
    price: Number(b.price) || 0,
    date: b.date,
    time_slot: b.timeSlot,
    notes: b.notes || '',
    status: b.status || 'pending',
    created_at: b.createdAt || new Date().toISOString(),
  }));

  const messageRows = (db.messages || []).map((m) => ({
    id: m.id,
    name: m.name,
    phone: m.phone || '',
    email: m.email || '',
    message: m.message,
    created_at: m.createdAt || new Date().toISOString(),
  }));

  // Upsert parents first (settings, users, categories, schedule)
  await Promise.all([
    upsertTable(env, 'settings', settingsRow),
    upsertTable(env, 'schedule', scheduleRow),
    upsertTable(env, 'users', userRows),
    upsertTable(env, 'categories', categoryRows),
    upsertTable(env, 'products', productRows),
    upsertTable(env, 'coupons', couponRows),
    upsertTable(env, 'offers', offerRows),
    upsertTable(env, 'orders', orderRows),
    upsertTable(env, 'bookings', bookingRows),
    upsertTable(env, 'messages', messageRows),
  ]);

  // Upsert FK-dependent rows (services, sessions)
  await Promise.all([
    upsertTable(env, 'services', serviceRows),
    upsertTable(env, 'sessions', sessionRows, 'token'),
  ]);

  // Remove deleted child rows before parent rows to respect FK constraints
  await deleteMissing(env, 'services', 'id', serviceRows.map((r) => r.id));
  await Promise.all([
    deleteMissing(env, 'categories', 'id', categoryRows.map((r) => r.id)),
    deleteMissing(env, 'products', 'id', productRows.map((r) => r.id)),
    deleteMissing(env, 'coupons', 'id', couponRows.map((r) => r.id)),
    deleteMissing(env, 'offers', 'id', offerRows.map((r) => r.id)),
    deleteMissing(env, 'sessions', 'token', sessionRows.map((r) => r.token)),
    deleteMissing(env, 'users', 'id', userRows.map((r) => r.id)),
  ]);
}
