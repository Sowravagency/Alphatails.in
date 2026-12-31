import { DEFAULT_DATA, generateId } from '../../shared/defaultData.js';
import { getActiveOfferForProduct } from '../../shared/offerPricing.js';
import { calculateDeliveryFee } from '../../shared/deliveryPricing.js';
import { notifyBookingCreated, notifyOrderCreated } from '../../shared/notifications.js';
import { PER_SERVICE_KEY, getCombinedEffectiveSchedule } from '../../shared/scheduleHelper.js';
import {
  hasSupabaseConfig,
  readSupabaseDB,
  writeSupabaseDB,
  getRateLimit,
  setRateLimit,
  deleteRateLimit,
} from '../../shared/supabaseDb.js';
import {
  ADMIN_EMAIL,
  hashPassword,
  verifyPassword,
  timingSafeEqual,
  generateToken,
  sanitizeUser,
} from '../../shared/auth.js';

const KV_KEY = 'alphatails_db';
const LOGIN_ATTEMPT_LIMIT = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const memoryAttempts = new Map();

const SECURITY_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store, no-cache, must-revalidate',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: SECURITY_HEADERS,
  });
}

function ensureShape(db) {
  if (!Array.isArray(db.users)) db.users = [];
  if (!db.sessions || typeof db.sessions !== 'object') db.sessions = {};
  if (!Array.isArray(db.coupons)) db.coupons = [];
  if (!Array.isArray(db.offers)) db.offers = [];
  if (!db.settings) db.settings = structuredClone(DEFAULT_DATA.settings);
  if (!db.settings.adminEmail) db.settings.adminEmail = ADMIN_EMAIL;
  if (!db.settings.siteImages) {
    db.settings.siteImages = structuredClone(DEFAULT_DATA.settings.siteImages);
  }
  if (!db.settings.promoBanner) {
    db.settings.promoBanner = structuredClone(DEFAULT_DATA.settings.promoBanner);
  }
  return db;
}

function computeCouponDiscount(db, rawCode, subtotal, scope = '') {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!code) return { error: 'Please enter a coupon code.', statusCode: 400 };
  const coupon = db.coupons.find((c) => (c.code || '').toUpperCase() === code);
  if (!coupon) return { error: `Coupon "${code}" not found.`, statusCode: 404 };
  if (coupon.active === false) return { error: `Coupon "${code}" is currently inactive.`, statusCode: 400 };
  const appliesTo = coupon.appliesTo === 'shop' || coupon.appliesTo === 'services' ? coupon.appliesTo : 'both';
  if (scope === 'shop' && appliesTo === 'services') {
    return { error: `Coupon "${code}" is valid only for Services bookings.`, statusCode: 400 };
  }
  if (scope === 'services' && appliesTo === 'shop') {
    return { error: `Coupon "${code}" is valid only for Shop products.`, statusCode: 400 };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (coupon.expiryDate && coupon.expiryDate < today) {
    return { error: `Coupon "${code}" has expired.`, statusCode: 400 };
  }
  const minAmt = Number(coupon.minOrderAmount) || 0;
  if (subtotal < minAmt) {
    return { error: `Minimum order amount for "${code}" is ₹${minAmt}/-.`, statusCode: 400 };
  }
  let discount = coupon.discountType === 'flat'
    ? Number(coupon.discountValue) || 0
    : Math.round((subtotal * (Number(coupon.discountValue) || 0)) / 100);
  const maxCap = Number(coupon.maxDiscount) || 0;
  if (coupon.discountType !== 'flat' && maxCap > 0 && discount > maxCap) {
    discount = maxCap;
  }
  discount = Math.max(0, Math.min(discount, subtotal));
  return {
    coupon,
    discountAmount: discount,
    finalTotal: Math.max(0, subtotal - discount),
  };
}

async function checkLoginRateLimit(env, ip) {
  const key = `ratelimit_login:${ip}`;
  const now = Date.now();
  const record = hasSupabaseConfig(env)
    ? await getRateLimit(env, key).catch(() => memoryAttempts.get(key))
    : env.ALPHATAILS_KV
      ? await env.ALPHATAILS_KV.get(key, 'json')
      : memoryAttempts.get(key);
  if (record && now - record.firstAt < LOGIN_WINDOW_MS && record.count >= LOGIN_ATTEMPT_LIMIT) {
    return false;
  }
  return true;
}

async function recordFailedLogin(env, ip) {
  const key = `ratelimit_login:${ip}`;
  const now = Date.now();
  let record = hasSupabaseConfig(env)
    ? await getRateLimit(env, key).catch(() => memoryAttempts.get(key))
    : env.ALPHATAILS_KV
      ? await env.ALPHATAILS_KV.get(key, 'json')
      : memoryAttempts.get(key);
  if (!record || now - record.firstAt >= LOGIN_WINDOW_MS) {
    record = { count: 1, firstAt: now };
  } else {
    record.count += 1;
  }
  if (hasSupabaseConfig(env)) {
    await setRateLimit(env, key, record).catch(() => memoryAttempts.set(key, record));
  } else if (env.ALPHATAILS_KV) {
    await env.ALPHATAILS_KV.put(key, JSON.stringify(record), { expirationTtl: 900 });
  } else {
    memoryAttempts.set(key, record);
  }
}

async function clearFailedLogin(env, ip) {
  const key = `ratelimit_login:${ip}`;
  if (hasSupabaseConfig(env)) await deleteRateLimit(env, key).catch(() => {});
  else if (env.ALPHATAILS_KV) await env.ALPHATAILS_KV.delete(key);
  else memoryAttempts.delete(key);
}

async function readKV(env) {
  if (hasSupabaseConfig(env)) {
    const db = await readSupabaseDB(env);
    return ensureShape(db);
  }
  if (!env.ALPHATAILS_KV) return ensureShape(structuredClone(DEFAULT_DATA));
  const raw = await env.ALPHATAILS_KV.get(KV_KEY, 'json');
  if (!raw) {
    const seed = ensureShape(structuredClone(DEFAULT_DATA));
    await env.ALPHATAILS_KV.put(KV_KEY, JSON.stringify(seed));
    return seed;
  }
  return ensureShape(raw);
}

async function writeKV(env, data) {
  if (hasSupabaseConfig(env)) {
    await writeSupabaseDB(env, data);
    return;
  }
  if (!env.ALPHATAILS_KV) {
    throw new Error('ALPHATAILS_KV binding is not configured in Cloudflare Settings -> Bindings.');
  }
  await env.ALPHATAILS_KV.put(KV_KEY, JSON.stringify(data));
}

function getExpectedPin(env, db) {
  return env.ADMIN_PIN || db.settings.adminPin || '1234';
}

function getAdminEmail(db) {
  return (db.settings?.adminEmail || ADMIN_EMAIL).toLowerCase();
}

function getSessionUser(db, request) {
  const token = request.headers.get('x-auth-token') || '';
  if (!token) return null;
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) || null;
}

function buildOrder(db, { source, userId, customerName, phone, email, address, deliveryCoords, items, paymentMethod, status, couponCode }) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: 'Cart is empty.', statusCode: 400 };
  }

  const resolvedItems = [];
  let subtotal = 0;

  for (const item of items) {
    const qty = Number(item.qty);
    if (!item.productId || !Number.isInteger(qty) || qty <= 0) {
      return { error: 'Invalid item quantity.', statusCode: 400 };
    }
    const product = db.products.find((p) => p.id === item.productId && p.active !== false);
    if (!product) {
      return { error: `Product not found: ${item.productId}`, statusCode: 404 };
    }
    if (product.stock < qty) {
      return { error: `Insufficient stock for ${product.name} (available: ${product.stock}).`, statusCode: 409 };
    }
    const bestOffer = getActiveOfferForProduct(product, db.offers);
    const unitPrice = bestOffer ? bestOffer.finalPrice : product.price;
    resolvedItems.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      weight: product.weight || '',
      qty,
      originalPrice: product.price,
      price: unitPrice,
      offerTitle: bestOffer ? bestOffer.offer.title : '',
    });
    subtotal += unitPrice * qty;
  }

  let appliedCouponCode = '';
  let discountAmount = 0;
  let matchedCoupon = null;
  if (couponCode && String(couponCode).trim()) {
    const check = computeCouponDiscount(db, couponCode, subtotal, 'shop');
    if (check.error) return { error: check.error, statusCode: check.statusCode };
    appliedCouponCode = check.coupon.code;
    discountAmount = check.discountAmount;
    matchedCoupon = check.coupon;
  }

  const deliveryInfo = source === 'offline'
    ? { fee: 0, distanceKm: 0, mode: 'offline' }
    : calculateDeliveryFee({ coords: deliveryCoords, paymentMethod, items: resolvedItems });
  const codMaxKm = Number.isFinite(Number(db.settings?.codMaxDistanceKm)) && Number(db.settings.codMaxDistanceKm) > 0
    ? Number(db.settings.codMaxDistanceKm)
    : 30;
  const isPayOnDelivery = paymentMethod === 'Cash on Delivery' || paymentMethod === 'UPI on Delivery';
  if (source !== 'offline' && isPayOnDelivery && deliveryInfo.ready && deliveryInfo.distanceKm > codMaxKm) {
    return {
      error: `Cash on Delivery & UPI on Delivery are available only within ${codMaxKm} km of our store (${deliveryInfo.distanceKm} km away). Please choose Online Payment (Cashfree) or Store Pickup.`,
      statusCode: 400,
    };
  }
  const deliveryFee = deliveryInfo.fee || 0;
  const total = Math.max(0, subtotal - discountAmount + deliveryFee);

  for (const line of resolvedItems) {
    const product = db.products.find((p) => p.id === line.productId);
    product.stock -= line.qty;
  }
  if (matchedCoupon) {
    matchedCoupon.usageCount = (Number(matchedCoupon.usageCount) || 0) + 1;
  }

  const order = {
    id: generateId(source === 'offline' ? 'POS' : 'ORD'),
    source,
    userId: userId || null,
    customerName: (customerName || 'Walk-in Customer').trim(),
    phone: (phone || '').trim(),
    email: (email || '').trim(),
    address: (address || '').trim(),
    deliveryCoords: deliveryCoords || null,
    deliveryDistanceKm: deliveryInfo.distanceKm,
    deliveryFee,
    items: resolvedItems,
    subtotal,
    couponCode: appliedCouponCode,
    discountAmount,
    total,
    paymentMethod: paymentMethod || (source === 'offline' ? 'Cash / UPI' : 'Cash on Delivery / UPI'),
    status: status || (source === 'offline' ? 'completed' : 'pending'),
    createdAt: new Date().toISOString(),
  };

  db.orders.unshift(order);
  return { order };
}

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api/, '');
  const method = request.method.toUpperCase();
  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';

  try {
    const db = await readKV(env);
    const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
      ? await request.json().catch(() => ({}))
      : {};

    // Public: Storefront
    if ((method === 'GET' || method === 'HEAD') && route === '/storefront') {
      const bookedSlotsByDate = {};
      for (const b of db.bookings) {
        if (b.status === 'cancelled') continue;
        if (!bookedSlotsByDate[b.date]) bookedSlotsByDate[b.date] = [];
        bookedSlotsByDate[b.date].push(b.timeSlot);
      }
      const todayStr = new Date().toISOString().slice(0, 10);
      const { adminPin: _pin, adminEmail: _ae, ...publicSettings } = db.settings;
      return jsonResponse({
        settings: publicSettings,
        categories: [...db.categories].sort((a, b) => a.order - b.order),
        services: db.services.filter((s) => s.active !== false),
        products: db.products.filter((p) => p.active !== false),
        offers: db.offers.filter((o) => o.active !== false && (!o.validUntil || o.validUntil >= todayStr)),
        coupons: db.coupons
          .filter((c) => c.active !== false && (!c.expiryDate || c.expiryDate >= todayStr))
          .map((c) => ({
            id: c.id,
            code: c.code,
            discountType: c.discountType,
            appliesTo: c.appliesTo || 'both',
            discountValue: c.discountValue,
            minOrderAmount: c.minOrderAmount || 0,
            expiryDate: c.expiryDate || '',
          })),
        schedule: { ...db.schedule, bookedSlotsByDate },
      });
    }

    // Public: Validate Coupon
    if (method === 'POST' && route === '/coupons/validate') {
      const subtotal = Math.max(0, Number(body.subtotal) || 0);
      const scope = body.scope === 'shop' || body.scope === 'services' ? body.scope : '';
      const result = computeCouponDiscount(db, body.code, subtotal, scope);
      if (result.error) return jsonResponse({ error: result.error }, result.statusCode);
      return jsonResponse({
        valid: true,
        coupon: {
          code: result.coupon.code,
          discountType: result.coupon.discountType,
          discountValue: result.coupon.discountValue,
        },
        discountAmount: result.discountAmount,
        finalTotal: result.finalTotal,
      });
    }

    // Auth: Signup (blocks admin email)
    if (method === 'POST' && route === '/auth/signup') {
      const name = (body.name || '').trim();
      const email = (body.email || '').trim().toLowerCase();
      const phone = (body.phone || '').trim();
      const password = String(body.password || '');

      if (!name || !email || !phone || password.length < 6) {
        return jsonResponse({ error: 'Name, email, phone, and a password of at least 6 characters are required.' }, 400);
      }
      if (email === getAdminEmail(db)) {
        return jsonResponse({ error: 'This email is reserved. Please use the Login form.' }, 403);
      }
      if (db.users.some((u) => u.email === email)) {
        return jsonResponse({ error: 'An account with this email already exists. Please log in.' }, 409);
      }

      const passwordHash = await hashPassword(password);
      const user = {
        id: generateId('USR'),
        name,
        email,
        phone,
        passwordHash,
        consentAcceptedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      const token = generateToken();
      db.users.push(user);
      db.sessions[token] = user.id;
      await writeKV(env, db);
      return jsonResponse({ token, user: sanitizeUser(user) }, 201);
    }

    // Auth: Login (Admin email redirects to /admin without public login)
    if (method === 'POST' && route === '/auth/login') {
      const email = (body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!email) {
        return jsonResponse({ error: 'Please enter your email address.' }, 400);
      }

      // Admin email NEVER logs into the public page
      if (email === getAdminEmail(db)) {
        if (!password) {
          return jsonResponse({ isAdmin: true, requiresPin: true, redirectTo: '/admin' });
        }
        const allowed = await checkLoginRateLimit(env, clientIp);
        if (!allowed) {
          return jsonResponse({ error: 'Too many failed attempts. Please wait 15 minutes.' }, 429);
        }
        if (!timingSafeEqual(password, getExpectedPin(env, db))) {
          await recordFailedLogin(env, clientIp);
          return jsonResponse({ error: 'Incorrect admin credentials.' }, 401);
        }
        await clearFailedLogin(env, clientIp);
        return jsonResponse({ isAdmin: true, redirectTo: '/admin' });
      }

      if (!password) {
        return jsonResponse({ error: 'Please enter your password.' }, 400);
      }
      const user = db.users.find((u) => u.email === email);
      let passwordOk = false;
      if (user) {
        try {
          passwordOk = await verifyPassword(password, user.passwordHash);
        } catch {
          passwordOk = false;
        }
      }
      if (!user || !passwordOk) {
        return jsonResponse({ error: 'Wrong email or password. Please try again.' }, 401);
      }
      const token = generateToken();
      db.sessions[token] = user.id;
      await writeKV(env, db);
      return jsonResponse({ token, user: sanitizeUser(user) });
    }

    // Auth: Current user + history
    if (method === 'GET' && route === '/auth/me') {
      const user = getSessionUser(db, request);
      if (!user) return jsonResponse({ error: 'Not logged in.' }, 401);
      const myOrders = db.orders.filter((o) => o.userId === user.id || (o.email && o.email.toLowerCase() === user.email));
      const myBookings = db.bookings.filter((b) => b.userId === user.id || (b.email && b.email.toLowerCase() === user.email));
      return jsonResponse({ user: sanitizeUser(user), orders: myOrders, bookings: myBookings });
    }

    // Auth: Forgot Password (generates 6-digit OTP valid for 15 minutes)
    if (method === 'POST' && route === '/auth/forgot-password') {
      const email = String(body.email || '').trim().toLowerCase();
      if (!email) return jsonResponse({ error: 'Please enter your email address.' }, 400);
      if (email === getAdminEmail(db)) {
        return jsonResponse({ error: 'Admin PIN resets are managed securely in Cloudflare Variables.' }, 403);
      }
      const user = db.users.find((u) => u.email === email);
      if (!user) {
        return jsonResponse({ ok: true, message: 'If an account exists for this email, a 6-digit reset code has been sent.' });
      }
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      const code = String(100000 + (arr[0] % 900000));
      const expiresAt = Date.now() + 15 * 60 * 1000;
      user.resetCode = code;
      user.resetExpiresAt = expiresAt;

      // Persist OTP in Supabase rate_limits (works with existing schema, locked under RLS)
      if (hasSupabaseConfig(env)) {
        await setRateLimit(env, `pwreset:${email}`, { count: Number(code), firstAt: expiresAt });
      } else {
        await writeKV(env, db);
      }

      // Send real OTP email via Resend when EMAIL_API_KEY is configured in Cloudflare
      const emailApiKey = String(env.EMAIL_API_KEY || '').trim();
      if (emailApiKey) {
        const fromAddr = String(env.EMAIL_FROM || 'AlphaTails <onboarding@resend.dev>').trim();
        const safeName = String(user.name || 'Customer').replace(/[<>]/g, '');
        const mailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${emailApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromAddr,
            to: [email],
            subject: 'Your AlphaTails Password Reset OTP',
            html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
              <h2 style="color:#123b36;margin:0 0 12px;">AlphaTails Password Reset</h2>
              <p style="color:#334155;">Hello ${safeName},</p>
              <p style="color:#334155;">Use this 6-digit OTP to reset your password (valid for 15 minutes):</p>
              <div style="font-size:28px;font-weight:800;letter-spacing:6px;color:#123b36;background:#f0fdfa;padding:12px 16px;border-radius:8px;text-align:center;margin:16px 0;">${code}</div>
              <p style="color:#64748b;font-size:13px;">If you did not request this, you can safely ignore this email.</p>
            </div>`,
          }),
        });
        if (!mailRes.ok) {
          const mailErr = await mailRes.json().catch(() => ({}));
          return jsonResponse({ error: mailErr.message || 'Could not send OTP email. Please check email settings or try again.' }, 502);
        }
        return jsonResponse({
          ok: true,
          message: `A 6-digit OTP has been sent to ${email} (valid for 15 minutes).`,
        });
      }

      // Demo fallback until EMAIL_API_KEY is added in Cloudflare
      return jsonResponse({
        ok: true,
        message: 'A 6-digit OTP has been generated (valid for 15 minutes). Add EMAIL_API_KEY in Cloudflare to send real emails.',
        demoResetCode: code,
      });
    }

    // Auth: Reset Password with 6-digit code
    if (method === 'POST' && route === '/auth/reset-password') {
      const email = String(body.email || '').trim().toLowerCase();
      const code = String(body.code || '').trim();
      const newPassword = String(body.newPassword || '');
      if (!email || !code || newPassword.length < 6) {
        return jsonResponse({ error: 'Email, 6-digit reset code, and a new password (6+ characters) are required.' }, 400);
      }
      const user = db.users.find((u) => u.email === email);
      if (!user) {
        return jsonResponse({ error: 'Reset code is invalid or expired. Please request a new code.' }, 400);
      }
      let storedCode = user.resetCode || '';
      let storedExpiresAt = Number(user.resetExpiresAt || 0);
      if (hasSupabaseConfig(env)) {
        const rec = await getRateLimit(env, `pwreset:${email}`);
        if (rec) {
          storedCode = String(rec.count);
          storedExpiresAt = Number(rec.firstAt || 0);
        }
      }
      if (!storedCode || !storedExpiresAt || Date.now() > storedExpiresAt) {
        return jsonResponse({ error: 'Reset code is invalid or expired. Please request a new code.' }, 400);
      }
      if (!timingSafeEqual(code, storedCode)) {
        return jsonResponse({ error: 'Incorrect reset code.' }, 400);
      }
      user.passwordHash = await hashPassword(newPassword);
      delete user.resetCode;
      delete user.resetExpiresAt;
      if (hasSupabaseConfig(env)) {
        await deleteRateLimit(env, `pwreset:${email}`).catch(() => {});
      }
      // Invalidate all existing sessions for security
      for (const [tok, uid] of Object.entries(db.sessions)) {
        if (uid === user.id) delete db.sessions[tok];
      }
      await writeKV(env, db);
      return jsonResponse({ ok: true, message: 'Password updated! You can now log in with your new password.' });
    }

    // Auth: Logout
    if (method === 'POST' && route === '/auth/logout') {
      const token = request.headers.get('x-auth-token') || '';
      if (token && db.sessions[token]) {
        delete db.sessions[token];
        await writeKV(env, db);
      }
      return jsonResponse({ ok: true });
    }

    // DPDP Right to Erasure: Delete customer account, sessions & anonymize PII in past orders/bookings
    if (method === 'DELETE' && route === '/auth/me') {
      const user = getSessionUser(db, request);
      if (!user) return jsonResponse({ error: 'Not logged in.' }, 401);
      const userEmail = (user.email || '').toLowerCase();
      for (const [tok, uid] of Object.entries(db.sessions)) {
        if (uid === user.id) delete db.sessions[tok];
      }
      for (const o of db.orders) {
        if (o.userId === user.id || (o.email && o.email.toLowerCase() === userEmail)) {
          o.userId = null;
          o.customerName = 'Deleted User';
          o.phone = '';
          o.email = '';
          o.address = '';
          o.deliveryCoords = null;
        }
      }
      for (const b of db.bookings) {
        if (b.userId === user.id || (b.email && b.email.toLowerCase() === userEmail)) {
          b.userId = null;
          b.customerName = 'Deleted User';
          b.phone = '';
          b.email = '';
          b.notes = '';
        }
      }
      db.users = db.users.filter((u) => u.id !== user.id);
      await writeKV(env, db);
      return jsonResponse({ ok: true });
    }

    // Protected: Bookings (must be logged in)
    if (method === 'POST' && route === '/bookings') {
      const user = getSessionUser(db, request);
      if (!user) {
        return jsonResponse({ error: 'Please log in or sign up before booking a service slot.' }, 401);
      }

      const { customerName, phone, email, petName, petBreed, serviceId, size, services: reqServices, homeVisit, homeAddress, couponCode, date, timeSlot, notes } = body;
      const rawItems = Array.isArray(reqServices) && reqServices.length > 0
        ? reqServices
        : (serviceId ? [{ serviceId, size }] : []);
      if (!petName?.trim() || rawItems.length === 0 || !date || !timeSlot) {
        return jsonResponse({ error: 'Please select at least one service and fill in all required booking fields.' }, 400);
      }
      if (rawItems.length > 20) {
        return jsonResponse({ error: 'You can book up to 20 services in a single appointment.' }, 400);
      }

      // Deduplicate by serviceId preserving order
      const seenIds = new Set();
      const resolvedItems = [];
      for (const item of rawItems) {
        const sId = String(item?.serviceId || '').trim();
        if (!sId || seenIds.has(sId)) continue;
        seenIds.add(sId);
        const service = sId === 'doctor-consultation'
          ? {
              id: 'doctor-consultation',
              categoryId: 'consultation',
              name: 'Doctor Consultation (Dr. Arjun Nair)',
              prices: { Standard: 499 },
            }
          : db.services.find((s) => s.id === sId && s.active !== false);
        if (!service) return jsonResponse({ error: 'One or more selected services are not available.' }, 404);
        const chosenSize = item?.size || Object.keys(service.prices)[0];
        const itemPrice = service.prices[chosenSize];
        if (typeof itemPrice !== 'number') return jsonResponse({ error: `Invalid pet size selected for ${service.name}.` }, 400);
        const category = db.categories.find((c) => c.id === service.categoryId);
        resolvedItems.push({
          serviceId: service.id,
          serviceName: service.name,
          categoryName: category?.name || service.categoryId,
          size: chosenSize,
          price: itemPrice,
        });
      }
      if (resolvedItems.length === 0) {
        return jsonResponse({ error: 'Please select at least one valid service.' }, 400);
      }

      const effectiveSched = getCombinedEffectiveSchedule(db.schedule, resolvedItems.map((x) => x.serviceId));
      if (effectiveSched.blockedDates.includes(date)) return jsonResponse({ error: 'This date is unavailable for the selected service(s).' }, 409);
      if (!effectiveSched.timeSlots.includes(timeSlot)) return jsonResponse({ error: 'Selected time slot is not available for the selected service(s).' }, 400);
      if (effectiveSched.blockedSlotsForDate(date).includes(timeSlot)) {
        return jsonResponse({ error: 'This time slot has been blocked for the selected service(s).' }, 409);
      }
      const alreadyBooked = db.bookings.some(
        (b) => b.date === date && b.timeSlot === timeSlot && b.status !== 'cancelled'
      );
      if (alreadyBooked) return jsonResponse({ error: 'This time slot is already booked. Please choose another.' }, 409);

      const isHomeVisit = Boolean(homeVisit);
      const cleanHomeAddress = String(homeAddress || '').trim();
      if (isHomeVisit && !cleanHomeAddress) {
        return jsonResponse({ error: 'Please enter your home address for Home Visit.' }, 400);
      }
      const homeVisitFee = isHomeVisit ? resolvedItems.length * 499 : 0;
      const grossTotal = resolvedItems.reduce((sum, x) => sum + x.price, 0) + homeVisitFee;
      let appliedCouponCode = '';
      let discountAmount = 0;
      let matchedCoupon = null;
      if (couponCode && String(couponCode).trim()) {
        const check = computeCouponDiscount(db, couponCode, grossTotal, 'services');
        if (check.error) return jsonResponse({ error: check.error }, check.statusCode);
        appliedCouponCode = check.coupon.code;
        discountAmount = check.discountAmount;
        matchedCoupon = check.coupon;
      }
      const totalPrice = Math.max(0, grossTotal - discountAmount);
      if (matchedCoupon) {
        matchedCoupon.usageCount = (Number(matchedCoupon.usageCount) || 0) + 1;
      }
      const uniqueCats = [...new Set(resolvedItems.map((x) => x.categoryName))];
      const uniqueSizes = [...new Set(resolvedItems.map((x) => x.size))];
      const joinedNotes = [
        isHomeVisit ? `Home Visit Address: ${cleanHomeAddress} (+₹${homeVisitFee})` : '',
        appliedCouponCode ? `Coupon: ${appliedCouponCode} (-₹${discountAmount})` : '',
        (notes || '').trim(),
      ].filter(Boolean).join('\n');
      const booking = {
        id: generateId('BK'),
        userId: user.id,
        customerName: (customerName || user.name).trim(),
        phone: (phone || user.phone).trim(),
        email: (email || user.email).trim().toLowerCase(),
        petName: petName.trim(),
        petBreed: (petBreed || '').trim(),
        serviceId: resolvedItems.map((x) => x.serviceId).join(','),
        serviceName: `${resolvedItems.map((x) => x.serviceName).join(' + ')}${isHomeVisit ? ' (Home Visit)' : ''}`,
        categoryName: uniqueCats.join(', '),
        size: resolvedItems.length === 1
          ? resolvedItems[0].size
          : (uniqueSizes.length === 1 ? uniqueSizes[0] : resolvedItems.map((x) => x.size).join(' + ')),
        price: totalPrice,
        date,
        timeSlot,
        notes: joinedNotes,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      db.bookings.unshift(booking);
      await writeKV(env, db);
      const bkNotify = notifyBookingCreated(env, db, booking);
      if (context.waitUntil) context.waitUntil(bkNotify);
      else await bkNotify;
      return jsonResponse(booking, 201);
    }

    // Protected: Online Orders (must be logged in)
    if (method === 'POST' && route === '/orders') {
      const user = getSessionUser(db, request);
      if (!user) {
        return jsonResponse({ error: 'Please log in or sign up before placing an order.' }, 401);
      }
      const { customerName, phone, email, address, deliveryCoords, items, paymentMethod, couponCode } = body;
      if (!address?.trim()) {
        return jsonResponse({ error: 'Delivery address is required.' }, 400);
      }
      const result = buildOrder(db, {
        source: 'online',
        userId: user.id,
        customerName: customerName || user.name,
        phone: phone || user.phone,
        email: (email || user.email).toLowerCase(),
        address,
        deliveryCoords,
        items,
        paymentMethod,
        couponCode,
        status: 'pending',
      });
      if (result.error) return jsonResponse({ error: result.error }, result.statusCode);
      await writeKV(env, db);
      const ordNotify = notifyOrderCreated(env, db, result.order);
      if (context.waitUntil) context.waitUntil(ordNotify);
      else await ordNotify;
      return jsonResponse(result.order, 201);
    }

    // Protected: Customer Cancel Order (blocked once order is packed / shipped / completed)
    const custCancelMatch = route.match(/^\/orders\/([^/]+)\/cancel$/);
    if (custCancelMatch && method === 'POST') {
      const user = getSessionUser(db, request);
      if (!user) return jsonResponse({ error: 'Please log in to cancel an order.' }, 401);
      const order = db.orders.find((o) => o.id === custCancelMatch[1]);
      if (!order) return jsonResponse({ error: 'Order not found.' }, 404);
      const isOwner = order.userId === user.id || (order.email && order.email.toLowerCase() === user.email);
      if (!isOwner) return jsonResponse({ error: 'Not authorized to cancel this order.' }, 403);
      if (!['pending', 'processing'].includes(order.status)) {
        return jsonResponse(
          { error: `This order cannot be cancelled because it is already "${order.status}".` },
          409
        );
      }
      for (const line of order.items) {
        const prod = db.products.find((p) => p.id === line.productId);
        if (prod) prod.stock += line.qty;
      }
      order.status = 'cancelled';
      await writeKV(env, db);
      return jsonResponse(order);
    }

    // Cashfree Payment Gateway (Server-side, Sandbox Dummy Credentials Fallback)
    if (method === 'POST' && route === '/payments/cashfree/create-order') {
      const user = getSessionUser(db, request);
      if (!user) return jsonResponse({ error: 'Please log in before making a payment.' }, 401);
      const { customerName, phone, email, address, deliveryCoords, items, couponCode } = body;
      if (!address?.trim()) return jsonResponse({ error: 'Delivery address is required.' }, 400);

      // Recalculate exact payable total on server (never trust client amount!)
      let subtotal = 0;
      const resolvedItems = [];
      for (const item of Array.isArray(items) ? items : []) {
        const qty = Number(item.qty);
        const prod = db.products.find((p) => p.id === item.productId && p.active !== false);
        if (!prod || !Number.isInteger(qty) || qty <= 0) {
          return jsonResponse({ error: 'Invalid cart item.' }, 400);
        }
        if (prod.stock < qty) {
          return jsonResponse({ error: `Insufficient stock for ${prod.name}.` }, 409);
        }
        const bestOffer = getActiveOfferForProduct(prod, db.offers);
        const unitPrice = bestOffer ? bestOffer.finalPrice : prod.price;
        resolvedItems.push({ productId: prod.id, weight: prod.weight || '', qty, price: unitPrice });
        subtotal += unitPrice * qty;
      }
      if (resolvedItems.length === 0) return jsonResponse({ error: 'Cart is empty.' }, 400);
      let discountAmount = 0;
      if (couponCode) {
        const check = computeCouponDiscount(db, couponCode, subtotal);
        if (check.error) return jsonResponse({ error: check.error }, check.statusCode);
        discountAmount = check.discountAmount;
      }
      const deliveryInfo = calculateDeliveryFee({
        coords: deliveryCoords,
        paymentMethod: 'Online Payment (Cashfree)',
        items: resolvedItems,
      });
      const amount = Math.max(1, subtotal - discountAmount + (deliveryInfo.fee || 0));
      const cfOrderId = generateId('CF');
      const appId = String(env.CASHFREE_APP_ID || 'TEST_DUMMY_APP_ID').trim();
      const secretKey = String(env.CASHFREE_SECRET_KEY || 'TEST_DUMMY_SECRET_KEY').trim();
      const isLiveConfigured = appId !== 'TEST_DUMMY_APP_ID' && secretKey !== 'TEST_DUMMY_SECRET_KEY' && appId.length > 0 && secretKey.length > 0;

      if (isLiveConfigured) {
        const cfEnv = String(env.CASHFREE_ENV || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
        const cfBase = cfEnv === 'production'
          ? 'https://api.cashfree.com/pg/orders'
          : 'https://sandbox.cashfree.com/pg/orders';
        const cfRes = await fetch(cfBase, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          },
          body: JSON.stringify({
            order_id: cfOrderId,
            order_amount: amount,
            order_currency: 'INR',
            customer_details: {
              customer_id: user.id,
              customer_name: (customerName || user.name).trim(),
              customer_email: (email || user.email).trim(),
              customer_phone: (phone || user.phone || '9999999999').replace(/\D/g, '').slice(-10) || '9999999999',
            },
          }),
        });
        const cfData = await cfRes.json().catch(() => ({}));
        if (!cfRes.ok) {
          let hint = '';
          const msg = String(cfData.message || '').toLowerCase();
          if (msg.includes('authentication')) {
            const secretIsTest = secretKey.startsWith('cfsk_ma_test_');
            const secretIsProd = secretKey.startsWith('cfsk_ma_prod_');
            const appLooksLikeSecret = appId.startsWith('cfsk_');
            if (appLooksLikeSecret) {
              hint = ' (Your App ID and Secret Key appear to be swapped in Cloudflare.)';
            } else if (secretIsTest && cfEnv === 'production') {
              hint = ' (You have a TEST secret key, but CASHFREE_ENV is set to "production". Change CASHFREE_ENV to "sandbox" or use Production keys.)';
            } else if (secretIsProd && cfEnv === 'sandbox') {
              hint = ' (You have a PRODUCTION secret key, but CASHFREE_ENV is "sandbox". Change CASHFREE_ENV to "production" or use Test keys.)';
            } else {
              hint = ` (Called Cashfree "${cfEnv}" mode. Please verify CASHFREE_APP_ID, CASHFREE_SECRET_KEY, and CASHFREE_ENV match the same Cashfree environment.)`;
            }
          }
          return jsonResponse({ error: `${cfData.message || 'Cashfree order creation failed.'}${hint}` }, 502);
        }
        return jsonResponse({
          mode: cfEnv,
          orderId: cfOrderId,
          paymentSessionId: cfData.payment_session_id,
          amount,
        });
      }

      // Dummy Sandbox Mode (safe for testing before adding real Cashfree keys)
      return jsonResponse({
        mode: 'sandbox-demo',
        orderId: cfOrderId,
        paymentSessionId: `demo_session_${cfOrderId}`,
        amount,
        message: 'Cashfree Sandbox Demo Mode active (using dummy credentials).',
      });
    }

    if (method === 'POST' && route === '/payments/cashfree/verify') {
      const user = getSessionUser(db, request);
      if (!user) return jsonResponse({ error: 'Not logged in.' }, 401);
      const { cfOrderId, status } = body;
      if (!cfOrderId) return jsonResponse({ error: 'Missing Cashfree order ID.' }, 400);
      const appId = String(env.CASHFREE_APP_ID || 'TEST_DUMMY_APP_ID').trim();
      const secretKey = String(env.CASHFREE_SECRET_KEY || 'TEST_DUMMY_SECRET_KEY').trim();
      const isLiveConfigured = appId !== 'TEST_DUMMY_APP_ID' && secretKey !== 'TEST_DUMMY_SECRET_KEY' && appId.length > 0 && secretKey.length > 0;

      if (isLiveConfigured) {
        const cfEnv = String(env.CASHFREE_ENV || 'sandbox').trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
        const cfBase = cfEnv === 'production'
          ? `https://api.cashfree.com/pg/orders/${encodeURIComponent(cfOrderId)}`
          : `https://sandbox.cashfree.com/pg/orders/${encodeURIComponent(cfOrderId)}`;
        const cfRes = await fetch(cfBase, {
          headers: {
            'x-client-id': appId,
            'x-client-secret': secretKey,
            'x-api-version': '2023-08-01',
          },
        });
        const cfData = await cfRes.json().catch(() => ({}));
        if (!cfRes.ok || cfData.order_status !== 'PAID') {
          return jsonResponse({ verified: false, error: 'Payment not completed yet.' }, 400);
        }
        return jsonResponse({ verified: true, paymentRef: cfOrderId, status: 'PAID' });
      }

      if (status !== 'PAID') {
        return jsonResponse({ verified: false, error: 'Sandbox payment cancelled.' }, 400);
      }
      return jsonResponse({ verified: true, paymentRef: `${cfOrderId}-DEMO`, status: 'PAID' });
    }

    // Public: Contact
    if (method === 'POST' && route === '/contact') {
      const { name, phone, email, message } = body;
      if (!name?.trim() || !message?.trim()) {
        return jsonResponse({ error: 'Name and message are required.' }, 400);
      }
      const entry = {
        id: generateId('MSG'),
        name: name.trim(),
        phone: (phone || '').trim(),
        email: (email || '').trim(),
        message: message.trim(),
        createdAt: new Date().toISOString(),
      };
      db.messages.unshift(entry);
      await writeKV(env, db);
      return jsonResponse(entry, 201);
    }

    // Admin Login (rate-limited + timing-safe)
    if (method === 'POST' && route === '/admin/login') {
      const allowed = await checkLoginRateLimit(env, clientIp);
      if (!allowed) {
        return jsonResponse({ error: 'Too many failed attempts. Please wait 15 minutes.' }, 429);
      }
      if (!body.pin || !timingSafeEqual(body.pin, getExpectedPin(env, db))) {
        await recordFailedLogin(env, clientIp);
        return jsonResponse({ error: 'Incorrect admin PIN.' }, 401);
      }
      await clearFailedLogin(env, clientIp);
      return jsonResponse({ ok: true });
    }

    // Admin Auth Gate
    if (route.startsWith('/admin')) {
      const pin = request.headers.get('x-admin-pin') || '';
      if (!pin || !timingSafeEqual(pin, getExpectedPin(env, db))) {
        return jsonResponse({ error: 'Invalid admin PIN' }, 401);
      }

      if (method === 'GET' && route === '/admin/overview') {
        const { adminPin: _pin, ...publicSettings } = db.settings;
        return jsonResponse({
          dbEngine: hasSupabaseConfig(env) ? 'supabase' : (env.ALPHATAILS_KV ? 'kv' : 'default'),
          settings: publicSettings,
          categories: [...db.categories].sort((a, b) => a.order - b.order),
          services: db.services,
          products: db.products,
          orders: db.orders,
          bookings: db.bookings,
          schedule: db.schedule,
          messages: db.messages,
          coupons: db.coupons,
          offers: db.offers,
        });
      }

      // Admin Coupons CRUD
      if (method === 'POST' && route === '/admin/coupons') {
        const code = String(body.code || '').trim().toUpperCase().replace(/\s+/g, '');
        const discountType = body.discountType === 'flat' ? 'flat' : 'percent';
        const discountValue = Number(body.discountValue);
        if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
          return jsonResponse({ error: 'Valid coupon code and discount value are required.' }, 400);
        }
        if (db.coupons.some((c) => (c.code || '').toUpperCase() === code)) {
          return jsonResponse({ error: `Coupon code "${code}" already exists.` }, 409);
        }
        const appliesTo = body.appliesTo === 'shop' || body.appliesTo === 'services' ? body.appliesTo : 'both';
        const coupon = {
          id: generateId('cpn'),
          code,
          discountType,
          appliesTo,
          discountValue,
          minOrderAmount: Math.max(0, Number(body.minOrderAmount) || 0),
          maxDiscount: Math.max(0, Number(body.maxDiscount) || 0),
          expiryDate: String(body.expiryDate || '').trim(),
          active: body.active !== false,
          usageCount: 0,
          createdAt: new Date().toISOString(),
        };
        db.coupons.unshift(coupon);
        await writeKV(env, db);
        return jsonResponse(coupon, 201);
      }

      const cpnMatch = route.match(/^\/admin\/coupons\/([^/]+)$/);
      if (cpnMatch) {
        const cpnId = cpnMatch[1];
        if (method === 'PUT') {
          const coupon = db.coupons.find((c) => c.id === cpnId);
          if (!coupon) return jsonResponse({ error: 'Coupon not found.' }, 404);
          if (body.code !== undefined) coupon.code = String(body.code).trim().toUpperCase().replace(/\s+/g, '');
          if (body.discountType !== undefined) coupon.discountType = body.discountType === 'flat' ? 'flat' : 'percent';
          if (body.appliesTo !== undefined) {
            coupon.appliesTo = body.appliesTo === 'shop' || body.appliesTo === 'services' ? body.appliesTo : 'both';
          }
          if (body.discountValue !== undefined) coupon.discountValue = Math.max(0, Number(body.discountValue));
          if (body.minOrderAmount !== undefined) coupon.minOrderAmount = Math.max(0, Number(body.minOrderAmount) || 0);
          if (body.maxDiscount !== undefined) coupon.maxDiscount = Math.max(0, Number(body.maxDiscount) || 0);
          if (body.expiryDate !== undefined) coupon.expiryDate = String(body.expiryDate || '').trim();
          if (body.active !== undefined) coupon.active = Boolean(body.active);
          await writeKV(env, db);
          return jsonResponse(coupon);
        }
        if (method === 'DELETE') {
          const idx = db.coupons.findIndex((c) => c.id === cpnId);
          if (idx === -1) return jsonResponse({ error: 'Coupon not found.' }, 404);
          db.coupons.splice(idx, 1);
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      // Admin Special Offers CRUD
      if (method === 'POST' && route === '/admin/offers') {
        const title = String(body.title || '').trim();
        if (!title) return jsonResponse({ error: 'Offer title is required.' }, 400);
        const productIds = Array.isArray(body.productIds)
          ? [...new Set(body.productIds.map((id) => String(id).trim()).filter(Boolean))]
          : [];
        const discountType = body.discountType === 'flat' ? 'flat' : 'percent';
        const discountValue = Math.max(0, Number(body.discountValue) || 0);
        const offer = {
          id: generateId('ofr'),
          title,
          description: String(body.description || '').trim(),
          badge: String(body.badge || 'Special Offer').trim(),
          discountText: String(body.discountText || '').trim(),
          discountType,
          discountValue,
          productIds,
          couponCode: String(body.couponCode || '').trim().toUpperCase(),
          targetLink: String(body.targetLink || '/shop').trim(),
          validUntil: String(body.validUntil || '').trim(),
          active: body.active !== false,
          createdAt: new Date().toISOString(),
        };
        db.offers.unshift(offer);
        await writeKV(env, db);
        return jsonResponse(offer, 201);
      }

      const ofrMatch = route.match(/^\/admin\/offers\/([^/]+)$/);
      if (ofrMatch) {
        const ofrId = ofrMatch[1];
        if (method === 'PUT') {
          const offer = db.offers.find((o) => o.id === ofrId);
          if (!offer) return jsonResponse({ error: 'Offer not found.' }, 404);
          for (const f of ['title', 'description', 'badge', 'discountText', 'targetLink', 'validUntil']) {
            if (body[f] !== undefined) offer[f] = String(body[f] || '').trim();
          }
          if (body.discountType !== undefined) offer.discountType = body.discountType === 'flat' ? 'flat' : 'percent';
          if (body.discountValue !== undefined) offer.discountValue = Math.max(0, Number(body.discountValue) || 0);
          if (Array.isArray(body.productIds)) {
            offer.productIds = [...new Set(body.productIds.map((id) => String(id).trim()).filter(Boolean))];
          }
          if (body.couponCode !== undefined) offer.couponCode = String(body.couponCode || '').trim().toUpperCase();
          if (body.active !== undefined) offer.active = Boolean(body.active);
          await writeKV(env, db);
          return jsonResponse(offer);
        }
        if (method === 'DELETE') {
          const idx = db.offers.findIndex((o) => o.id === ofrId);
          if (idx === -1) return jsonResponse({ error: 'Offer not found.' }, 404);
          db.offers.splice(idx, 1);
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      if (method === 'POST' && route === '/admin/products') {
        const {
          name, sku, category, pet_type, weight, mfd_date, exp_date,
          price, mrp, stock, badge, brand, description, image_url, image,
        } = body;
        if (!name?.trim() || Number(price) < 0 || Number(stock) < 0) {
          return jsonResponse({ error: 'Valid product name, price, and stock are required.' }, 400);
        }
        const resolvedImg = String(image_url ?? image ?? '').trim();
        const product = {
          id: generateId('prod'),
          sku: (sku || `AT-${Date.now().toString().slice(-4)}`).trim(),
          name: name.trim(),
          category: (category || 'General').trim(),
          pet_type: String(pet_type || '').trim(),
          weight: String(weight || '').trim(),
          mfd_date: String(mfd_date || '').trim(),
          exp_date: String(exp_date || '').trim(),
          price: Number(price),
          mrp: mrp !== undefined && mrp !== '' ? Math.max(0, Number(mrp)) : 0,
          stock: Number(stock),
          badge: (badge || '').trim(),
          brand: String(brand || '').trim(),
          description: (description || '').trim(),
          image_url: resolvedImg,
          image: resolvedImg,
          active: true,
        };
        db.products.unshift(product);
        await writeKV(env, db);
        return jsonResponse(product, 201);
      }

      if (method === 'POST' && route === '/admin/products/bulk') {
        const items = Array.isArray(body.products) ? body.products : [];
        if (items.length === 0) {
          return jsonResponse({ error: 'No product rows found in CSV.' }, 400);
        }
        let added = 0;
        let updated = 0;
        let skipped = 0;
        const cleanNum = (v) => {
          const n = Number(String(v ?? '').replace(/[₹,/\-\s]/g, ''));
          return Number.isFinite(n) && n >= 0 ? n : 0;
        };
        for (const row of items) {
          const name = String(row?.name || '').trim();
          if (!name) {
            skipped += 1;
            continue;
          }
          const rawSku = String(row?.sku || '').trim();
          const resolvedImg = String(row?.image_url ?? row?.image ?? '').trim();
          const existing = rawSku
            ? db.products.find((p) => (p.sku || '').toLowerCase() === rawSku.toLowerCase())
            : null;
          if (existing) {
            existing.name = name;
            if (row.category !== undefined && String(row.category).trim()) existing.category = String(row.category).trim();
            if (row.pet_type !== undefined) existing.pet_type = String(row.pet_type).trim();
            if (row.weight !== undefined) existing.weight = String(row.weight).trim();
            if (row.mfd_date !== undefined) existing.mfd_date = String(row.mfd_date).trim();
            if (row.exp_date !== undefined) existing.exp_date = String(row.exp_date).trim();
            if (row.price !== undefined && String(row.price).trim() !== '') existing.price = cleanNum(row.price);
            if (row.mrp !== undefined && String(row.mrp).trim() !== '') existing.mrp = cleanNum(row.mrp);
            if (row.stock !== undefined && String(row.stock).trim() !== '') existing.stock = Math.floor(cleanNum(row.stock));
            if (row.badge !== undefined) existing.badge = String(row.badge).trim();
            if (row.brand !== undefined) existing.brand = String(row.brand).trim();
            if (row.description !== undefined) existing.description = String(row.description).trim();
            if (resolvedImg) {
              existing.image_url = resolvedImg;
              existing.image = resolvedImg;
            }
            existing.active = true;
            updated += 1;
          } else {
            db.products.unshift({
              id: generateId('prod'),
              sku: rawSku || `AT-${Date.now().toString().slice(-4)}-${added}`,
              name,
              category: String(row.category || 'General').trim(),
              pet_type: String(row.pet_type || '').trim(),
              weight: String(row.weight || '').trim(),
              mfd_date: String(row.mfd_date || '').trim(),
              exp_date: String(row.exp_date || '').trim(),
              price: cleanNum(row.price),
              mrp: row.mrp !== undefined && String(row.mrp).trim() !== '' ? cleanNum(row.mrp) : 0,
              stock: Math.floor(cleanNum(row.stock)),
              badge: String(row.badge || '').trim(),
              brand: String(row.brand || '').trim(),
              description: String(row.description || '').trim(),
              image_url: resolvedImg,
              image: resolvedImg,
              active: true,
            });
            added += 1;
          }
        }
        await writeKV(env, db);
        return jsonResponse({ added, updated, skipped }, 201);
      }

      const prodMatch = route.match(/^\/admin\/products\/([^/]+)$/);
      if (prodMatch) {
        const prodId = prodMatch[1];
        if (method === 'PUT') {
          const product = db.products.find((p) => p.id === prodId);
          if (!product) return jsonResponse({ error: 'Product not found.' }, 404);
          for (const f of ['name', 'sku', 'category', 'pet_type', 'weight', 'mfd_date', 'exp_date', 'badge', 'brand', 'description']) {
            if (body[f] !== undefined) product[f] = String(body[f]).trim();
          }
          if (body.image_url !== undefined || body.image !== undefined) {
            const resolvedImg = String(body.image_url ?? body.image ?? '').trim();
            product.image_url = resolvedImg;
            product.image = resolvedImg;
          }
          if (body.price !== undefined) product.price = Math.max(0, Number(body.price));
          if (body.mrp !== undefined) product.mrp = body.mrp === '' ? 0 : Math.max(0, Number(body.mrp));
          if (body.stock !== undefined) product.stock = Math.max(0, Number(body.stock));
          if (body.active !== undefined) product.active = Boolean(body.active);
          await writeKV(env, db);
          return jsonResponse(product);
        }
        if (method === 'DELETE') {
          const idx = db.products.findIndex((p) => p.id === prodId);
          if (idx === -1) return jsonResponse({ error: 'Product not found.' }, 404);
          db.products.splice(idx, 1);
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      if (method === 'POST' && route === '/admin/offline-sale') {
        const { customerName, phone, items, paymentMethod } = body;
        const result = buildOrder(db, {
          source: 'offline',
          customerName: customerName || 'Walk-in Store Customer',
          phone,
          items,
          paymentMethod: paymentMethod || 'Store Cash / UPI',
          status: 'completed',
        });
        if (result.error) return jsonResponse({ error: result.error }, result.statusCode);
        await writeKV(env, db);
        return jsonResponse(result.order, 201);
      }

      const ordMatch = route.match(/^\/admin\/orders\/([^/]+)$/);
      if (ordMatch && method === 'PATCH') {
        const order = db.orders.find((o) => o.id === ordMatch[1]);
        if (!order) return jsonResponse({ error: 'Order not found.' }, 404);
        const nextStatus = body.status;
        if (!['pending', 'processing', 'packed', 'shipped', 'completed', 'cancelled'].includes(nextStatus)) {
          return jsonResponse({ error: 'Invalid order status.' }, 400);
        }
        if (order.status !== 'cancelled' && nextStatus === 'cancelled') {
          for (const line of order.items) {
            const prod = db.products.find((p) => p.id === line.productId);
            if (prod) prod.stock += line.qty;
          }
        }
        order.status = nextStatus;
        await writeKV(env, db);
        return jsonResponse(order);
      }

      const bkMatch = route.match(/^\/admin\/bookings\/([^/]+)$/);
      if (bkMatch && method === 'PATCH') {
        const booking = db.bookings.find((b) => b.id === bkMatch[1]);
        if (!booking) return jsonResponse({ error: 'Booking not found.' }, 404);
        if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(body.status)) {
          return jsonResponse({ error: 'Invalid booking status.' }, 400);
        }
        booking.status = body.status;
        await writeKV(env, db);
        return jsonResponse(booking);
      }

      if (method === 'PUT' && route === '/admin/settings/media') {
        if (body.siteImages && typeof body.siteImages === 'object') {
          db.settings.siteImages = {
            ...db.settings.siteImages,
            ...Object.fromEntries(
              Object.entries(body.siteImages).map(([k, v]) => [k, String(v || '').trim()])
            ),
          };
        }
        if (body.promoBanner && typeof body.promoBanner === 'object') {
          db.settings.promoBanner = {
            enabled: Boolean(body.promoBanner.enabled),
            image: String(body.promoBanner.image || '').trim(),
            productId: String(body.promoBanner.productId || '').trim(),
          };
        }
        if (body.codMaxDistanceKm !== undefined) {
          const parsedKm = Number(body.codMaxDistanceKm);
          if (Number.isFinite(parsedKm) && parsedKm >= 1 && parsedKm <= 500) {
            db.settings.codMaxDistanceKm = Math.round(parsedKm * 10) / 10;
          }
        }
        if (Array.isArray(body.shopCategories)) {
          db.settings.shopCategories = body.shopCategories
            .map((c) => ({
              name: String(c?.name || '').trim(),
              subCategories: (Array.isArray(c?.subCategories) ? c.subCategories : [])
                .map((sc) => ({
                  name: String(typeof sc === 'string' ? sc : sc?.name || '').trim(),
                  ...(Array.isArray(sc?.children) && sc.children.length > 0
                    ? { children: sc.children.map((ch) => String(ch || '').trim()).filter(Boolean) }
                    : {}),
                }))
                .filter((sc) => sc.name),
            }))
            .filter((c) => c.name);
        }
        await writeKV(env, db);
        return jsonResponse({
          siteImages: db.settings.siteImages,
          promoBanner: db.settings.promoBanner,
          codMaxDistanceKm: db.settings.codMaxDistanceKm ?? 30,
          shopCategories: db.settings.shopCategories || null,
        });
      }

      if (method === 'POST' && route === '/admin/categories') {
        const name = String(body.name || '').trim();
        const description = String(body.description || '').trim();
        const image = String(body.image || '').trim();
        if (!name) return jsonResponse({ error: 'Category name is required.' }, 400);
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat';
        const id = db.categories.some((c) => c.id === slug) ? generateId('cat') : slug;
        const maxOrder = db.categories.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0);
        const rawSubs = Array.isArray(body.subCategories)
          ? body.subCategories
          : String(body.subCategories || '').split(',');
        const subCategories = rawSubs
          .map((s) => (typeof s === 'string' ? s.trim() : String(s?.name || '').trim()))
          .filter(Boolean)
          .map((subName) => ({
            id: subName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || generateId('sub'),
            name: subName,
          }));
        const cat = { id, name, description, image, order: maxOrder + 1, subCategories };
        db.categories.push(cat);
        await writeKV(env, db);
        return jsonResponse(cat, 201);
      }

      const subCatCreateMatch = route.match(/^\/admin\/categories\/([^/]+)\/subcategories$/);
      if (subCatCreateMatch && method === 'POST') {
        const cat = db.categories.find((c) => c.id === subCatCreateMatch[1]);
        if (!cat) return jsonResponse({ error: 'Category not found.' }, 404);
        const name = String(body.name || '').trim();
        if (!name) return jsonResponse({ error: 'Sub-category name is required.' }, 400);
        if (!Array.isArray(cat.subCategories)) cat.subCategories = [];
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sub';
        const id = cat.subCategories.some((s) => s.id === slug) ? generateId('sub') : slug;
        const sub = { id, name };
        cat.subCategories.push(sub);
        await writeKV(env, db);
        return jsonResponse(sub, 201);
      }

      const subCatItemMatch = route.match(/^\/admin\/categories\/([^/]+)\/subcategories\/([^/]+)$/);
      if (subCatItemMatch) {
        const cat = db.categories.find((c) => c.id === subCatItemMatch[1]);
        if (!cat) return jsonResponse({ error: 'Category not found.' }, 404);
        if (!Array.isArray(cat.subCategories)) cat.subCategories = [];
        const subId = subCatItemMatch[2];
        if (method === 'PUT') {
          const sub = cat.subCategories.find((s) => s.id === subId);
          if (!sub) return jsonResponse({ error: 'Sub-category not found.' }, 404);
          if (body.name !== undefined) sub.name = String(body.name).trim();
          await writeKV(env, db);
          return jsonResponse(sub);
        }
        if (method === 'DELETE') {
          const idx = cat.subCategories.findIndex((s) => s.id === subId);
          if (idx === -1) return jsonResponse({ error: 'Sub-category not found.' }, 404);
          cat.subCategories.splice(idx, 1);
          for (const srv of db.services) {
            if (srv.categoryId === cat.id && srv.subCategoryId === subId) {
              srv.subCategoryId = '';
            }
          }
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      const catMatch = route.match(/^\/admin\/categories\/([^/]+)$/);
      if (catMatch) {
        const catId = catMatch[1];
        if (method === 'PUT') {
          const cat = db.categories.find((c) => c.id === catId);
          if (!cat) return jsonResponse({ error: 'Category not found.' }, 404);
          if (body.name !== undefined) cat.name = String(body.name).trim();
          if (body.description !== undefined) cat.description = String(body.description).trim();
          if (body.image !== undefined) cat.image = String(body.image).trim();
          await writeKV(env, db);
          return jsonResponse(cat);
        }
        if (method === 'DELETE') {
          const idx = db.categories.findIndex((c) => c.id === catId);
          if (idx === -1) return jsonResponse({ error: 'Category not found.' }, 404);
          db.categories.splice(idx, 1);
          db.services = db.services.filter((s) => s.categoryId !== catId);
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      if (method === 'POST' && route === '/admin/services') {
        const { categoryId, subCategoryId, name, description, pricingType, prices, durationMinutes } = body;
        if (!categoryId || !name?.trim() || !prices || Object.keys(prices).length === 0) {
          return jsonResponse({ error: 'Category, service name, and prices are required.' }, 400);
        }
        const cleanPrices = {};
        for (const [k, v] of Object.entries(prices)) {
          cleanPrices[k.trim()] = Math.max(0, Number(v));
        }
        const service = {
          id: generateId('srv'),
          categoryId,
          subCategoryId: String(subCategoryId || '').trim(),
          name: name.trim(),
          description: (description || '').trim(),
          pricingType: pricingType === 'flat' ? 'flat' : 'sized',
          prices: cleanPrices,
          durationMinutes: Number(durationMinutes) || 60,
          active: true,
        };
        db.services.push(service);
        await writeKV(env, db);
        return jsonResponse(service, 201);
      }

      const srvMatch = route.match(/^\/admin\/services\/([^/]+)$/);
      if (srvMatch) {
        const srvId = srvMatch[1];
        if (method === 'PUT') {
          const service = db.services.find((s) => s.id === srvId);
          if (!service) return jsonResponse({ error: 'Service not found.' }, 404);
          if (body.name !== undefined) service.name = String(body.name).trim();
          if (body.categoryId !== undefined) service.categoryId = body.categoryId;
          if (body.subCategoryId !== undefined) service.subCategoryId = String(body.subCategoryId || '').trim();
          if (body.description !== undefined) service.description = String(body.description).trim();
          if (body.pricingType !== undefined) service.pricingType = body.pricingType;
          if (body.durationMinutes !== undefined) service.durationMinutes = Number(body.durationMinutes);
          if (body.active !== undefined) service.active = Boolean(body.active);
          if (body.prices && typeof body.prices === 'object') {
            const cleanPrices = {};
            for (const [k, v] of Object.entries(body.prices)) {
              if (k.trim()) cleanPrices[k.trim()] = Math.max(0, Number(v));
            }
            service.prices = cleanPrices;
          }
          await writeKV(env, db);
          return jsonResponse(service);
        }
        if (method === 'DELETE') {
          const idx = db.services.findIndex((s) => s.id === srvId);
          if (idx === -1) return jsonResponse({ error: 'Service not found.' }, 404);
          db.services.splice(idx, 1);
          await writeKV(env, db);
          return jsonResponse({ ok: true });
        }
      }

      const ensurePerServiceEntry = (serviceId) => {
        if (!db.schedule.blockedSlots || typeof db.schedule.blockedSlots !== 'object') db.schedule.blockedSlots = {};
        if (!db.schedule.blockedSlots[PER_SERVICE_KEY] || typeof db.schedule.blockedSlots[PER_SERVICE_KEY] !== 'object') {
          db.schedule.blockedSlots[PER_SERVICE_KEY] = {};
        }
        const map = db.schedule.blockedSlots[PER_SERVICE_KEY];
        if (!map[serviceId]) {
          map[serviceId] = {
            timeSlots: [...(db.schedule.timeSlots || [])],
            blockedDates: [],
            blockedSlots: {},
          };
        }
        return map[serviceId];
      };

      if (route === '/admin/schedule/slots') {
        const slot = body.slot?.trim();
        const scopeId = String(body.serviceId || '').trim();
        const isScoped = scopeId && scopeId !== 'global';
        if (method === 'POST') {
          if (!slot) return jsonResponse({ error: 'Time slot label is required.' }, 400);
          if (isScoped) {
            const entry = ensurePerServiceEntry(scopeId);
            if (!Array.isArray(entry.timeSlots)) entry.timeSlots = [...(db.schedule.timeSlots || [])];
            if (!entry.timeSlots.includes(slot)) {
              entry.timeSlots.push(slot);
              await writeKV(env, db);
            }
          } else if (!db.schedule.timeSlots.includes(slot)) {
            db.schedule.timeSlots.push(slot);
            await writeKV(env, db);
          }
          return jsonResponse(db.schedule);
        }
        if (method === 'DELETE') {
          if (isScoped) {
            const entry = ensurePerServiceEntry(scopeId);
            entry.timeSlots = (entry.timeSlots || []).filter((s) => s !== slot);
          } else {
            db.schedule.timeSlots = db.schedule.timeSlots.filter((s) => s !== slot);
          }
          await writeKV(env, db);
          return jsonResponse(db.schedule);
        }
      }

      if (method === 'POST' && route === '/admin/schedule/block-date') {
        const { date, blocked, serviceId } = body;
        if (!date) return jsonResponse({ error: 'Date is required.' }, 400);
        const scopeId = String(serviceId || '').trim();
        if (scopeId && scopeId !== 'global') {
          const entry = ensurePerServiceEntry(scopeId);
          const set = new Set(Array.isArray(entry.blockedDates) ? entry.blockedDates : []);
          if (blocked) set.add(date);
          else set.delete(date);
          entry.blockedDates = [...set].sort();
        } else {
          const set = new Set(db.schedule.blockedDates);
          if (blocked) set.add(date);
          else set.delete(date);
          db.schedule.blockedDates = [...set].sort();
        }
        await writeKV(env, db);
        return jsonResponse(db.schedule);
      }

      if (method === 'POST' && route === '/admin/schedule/block-slot') {
        const { date, timeSlot, blocked, serviceId } = body;
        if (!date || !timeSlot) return jsonResponse({ error: 'Date and time slot are required.' }, 400);
        const scopeId = String(serviceId || '').trim();
        if (scopeId && scopeId !== 'global') {
          const entry = ensurePerServiceEntry(scopeId);
          if (!entry.blockedSlots || typeof entry.blockedSlots !== 'object') entry.blockedSlots = {};
          const current = new Set(entry.blockedSlots[date] || []);
          if (blocked) current.add(timeSlot);
          else current.delete(timeSlot);
          if (current.size === 0) delete entry.blockedSlots[date];
          else entry.blockedSlots[date] = [...current];
        } else {
          const current = new Set(db.schedule.blockedSlots[date] || []);
          if (blocked) current.add(timeSlot);
          else current.delete(timeSlot);
          if (current.size === 0) delete db.schedule.blockedSlots[date];
          else db.schedule.blockedSlots[date] = [...current];
        }
        await writeKV(env, db);
        return jsonResponse(db.schedule);
      }

      if (method === 'POST' && route === '/admin/schedule/reset-service') {
        const scopeId = String(body.serviceId || '').trim();
        if (scopeId && db.schedule.blockedSlots?.[PER_SERVICE_KEY]?.[scopeId]) {
          delete db.schedule.blockedSlots[PER_SERVICE_KEY][scopeId];
          if (Object.keys(db.schedule.blockedSlots[PER_SERVICE_KEY]).length === 0) {
            delete db.schedule.blockedSlots[PER_SERVICE_KEY];
          }
          await writeKV(env, db);
        }
        return jsonResponse(db.schedule);
      }
    }

    return jsonResponse({ error: 'Not found' }, 404);
  } catch (err) {
    console.error('[AlphaTails API Error]', err);
    const msg = String(err?.message || '');
    // Preserve friendly config errors for admin setup; hide raw internal DB details
    const isSafeConfigMsg = msg.includes('ALPHATAILS_KV binding is not configured');
    return jsonResponse(
      { error: isSafeConfigMsg ? msg : 'Internal server error. Please try again.' },
      500
    );
  }
}
