import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readDB, writeDB, generateId } from './db.js';
import {
  ADMIN_EMAIL,
  hashPassword,
  verifyPassword,
  timingSafeEqual,
  generateToken,
  sanitizeUser,
} from '../shared/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

import { DEFAULT_DATA } from '../shared/defaultData.js';
import { getActiveOfferForProduct } from '../shared/offerPricing.js';
import { calculateDeliveryFee } from '../shared/deliveryPricing.js';
import { PER_SERVICE_KEY, getCombinedEffectiveSchedule } from '../shared/scheduleHelper.js';

function ensureShape(db) {
  if (!Array.isArray(db.users)) db.users = [];
  if (!db.sessions || typeof db.sessions !== 'object') db.sessions = {};
  if (!Array.isArray(db.coupons)) db.coupons = [];
  if (!Array.isArray(db.offers)) db.offers = [];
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

function getSessionUser(db, req) {
  const token = req.header('x-auth-token') || '';
  if (!token) return null;
  const userId = db.sessions[token];
  if (!userId) return null;
  return db.users.find((u) => u.id === userId) || null;
}

async function requireAdmin(req, res, next) {
  const pin = req.header('x-admin-pin') || '';
  const db = ensureShape(await readDB());
  const expected = process.env.ADMIN_PIN || db.settings.adminPin || '1234';
  if (!pin || !timingSafeEqual(pin, expected)) {
    return res.status(401).json({ error: 'Invalid admin PIN' });
  }
  req.db = db;
  next();
}

// Public storefront data
app.get('/api/storefront', async (_req, res) => {
  const db = ensureShape(await readDB());
  const bookedSlotsByDate = {};
  for (const b of db.bookings) {
    if (b.status === 'cancelled') continue;
    if (!bookedSlotsByDate[b.date]) bookedSlotsByDate[b.date] = [];
    bookedSlotsByDate[b.date].push(b.timeSlot);
  }
  const todayStr = new Date().toISOString().slice(0, 10);
  const { adminPin: _pin, adminEmail: _ae, ...publicSettings } = db.settings;
  res.json({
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
    schedule: {
      ...db.schedule,
      bookedSlotsByDate,
    },
  });
});

// Public: Validate Coupon
app.post('/api/coupons/validate', async (req, res) => {
  const db = ensureShape(await readDB());
  const subtotal = Math.max(0, Number(req.body?.subtotal) || 0);
  const result = computeCouponDiscount(db, req.body?.code, subtotal);
  if (result.error) return res.status(result.statusCode).json({ error: result.error });
  res.json({
    valid: true,
    coupon: {
      code: result.coupon.code,
      discountType: result.coupon.discountType,
      discountValue: result.coupon.discountValue,
    },
    discountAmount: result.discountAmount,
    finalTotal: result.finalTotal,
  });
});

// Auth: Signup
app.post('/api/auth/signup', async (req, res) => {
  const db = ensureShape(await readDB());
  const name = (req.body?.name || '').trim();
  const email = (req.body?.email || '').trim().toLowerCase();
  const phone = (req.body?.phone || '').trim();
  const password = String(req.body?.password || '');
  const adminEmail = (db.settings.adminEmail || ADMIN_EMAIL).toLowerCase();

  if (!name || !email || !phone || password.length < 6) {
    return res.status(400).json({ error: 'Name, email, phone, and password (6+ chars) are required.' });
  }
  if (email === adminEmail) {
    return res.status(403).json({ error: 'This email is reserved. Please use the Login form.' });
  }
  if (db.users.some((u) => u.email === email)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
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
  await writeDB(db);
  res.status(201).json({ token, user: sanitizeUser(user) });
});

// Auth: Login (Admin email redirects to /admin without logging into public page)
app.post('/api/auth/login', async (req, res) => {
  const db = ensureShape(await readDB());
  const email = (req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const adminEmail = (db.settings.adminEmail || ADMIN_EMAIL).toLowerCase();
  const expectedPin = process.env.ADMIN_PIN || db.settings.adminPin || '1234';

  if (!email) return res.status(400).json({ error: 'Please enter your email address.' });

  if (email === adminEmail) {
    if (!password) {
      return res.json({ isAdmin: true, requiresPin: true, redirectTo: '/admin' });
    }
    if (!timingSafeEqual(password, expectedPin)) {
      return res.status(401).json({ error: 'Incorrect admin credentials.' });
    }
    return res.json({ isAdmin: true, redirectTo: '/admin' });
  }

  if (!password) return res.status(400).json({ error: 'Please enter your password.' });
  const user = db.users.find((u) => u.email === email);
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const token = generateToken();
  db.sessions[token] = user.id;
  await writeDB(db);
  res.json({ token, user: sanitizeUser(user) });
});

// Auth: Me
app.get('/api/auth/me', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) return res.status(401).json({ error: 'Not logged in.' });
  const myOrders = db.orders.filter((o) => o.userId === user.id || (o.email && o.email.toLowerCase() === user.email));
  const myBookings = db.bookings.filter((b) => b.userId === user.id || (b.email && b.email.toLowerCase() === user.email));
  res.json({ user: sanitizeUser(user), orders: myOrders, bookings: myBookings });
});

// Auth: Forgot Password (generates 6-digit OTP valid for 15 minutes)
app.post('/api/auth/forgot-password', async (req, res) => {
  const db = ensureShape(await readDB());
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Please enter your email address.' });
  const adminEmail = (db.settings.adminEmail || ADMIN_EMAIL).toLowerCase();
  if (email === adminEmail) {
    return res.status(403).json({ error: 'Admin PIN resets are managed in server environment variables.' });
  }
  const user = db.users.find((u) => u.email === email);
  if (!user) {
    return res.json({ ok: true, message: 'If an account exists for this email, a 6-digit reset code has been generated.' });
  }
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const code = String(100000 + (arr[0] % 900000));
  user.resetCode = code;
  user.resetExpiresAt = Date.now() + 15 * 60 * 1000;
  await writeDB(db);
  const payload = { ok: true, message: 'A 6-digit password reset code has been generated (valid for 15 minutes).' };
  if (!process.env.EMAIL_API_KEY) payload.demoResetCode = code;
  res.json(payload);
});

// Auth: Reset Password with 6-digit code
app.post('/api/auth/reset-password', async (req, res) => {
  const db = ensureShape(await readDB());
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const newPassword = String(req.body?.newPassword || '');
  if (!email || !code || newPassword.length < 6) {
    return res.status(400).json({ error: 'Email, 6-digit reset code, and a new password (6+ characters) are required.' });
  }
  const user = db.users.find((u) => u.email === email);
  if (!user || !user.resetCode || !user.resetExpiresAt || Date.now() > user.resetExpiresAt) {
    return res.status(400).json({ error: 'Reset code is invalid or expired. Please request a new code.' });
  }
  if (!timingSafeEqual(code, user.resetCode)) {
    return res.status(400).json({ error: 'Incorrect reset code.' });
  }
  user.passwordHash = await hashPassword(newPassword);
  delete user.resetCode;
  delete user.resetExpiresAt;
  for (const [tok, uid] of Object.entries(db.sessions)) {
    if (uid === user.id) delete db.sessions[tok];
  }
  await writeDB(db);
  res.json({ ok: true, message: 'Password updated! You can now log in with your new password.' });
});

// Auth: Logout
app.post('/api/auth/logout', async (req, res) => {
  const db = ensureShape(await readDB());
  const token = req.header('x-auth-token') || '';
  if (token && db.sessions[token]) {
    delete db.sessions[token];
    await writeDB(db);
  }
  res.json({ ok: true });
});

// DPDP Right to Erasure: Delete customer account, sessions & anonymize PII in past orders/bookings
app.delete('/api/auth/me', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) return res.status(401).json({ error: 'Not logged in.' });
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
  await writeDB(db);
  res.json({ ok: true });
});

// Protected: Create appointment booking
app.post('/api/bookings', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in or sign up before booking a service slot.' });
  }

  const { customerName, phone, email, petName, petBreed, serviceId, size, services: reqServices, homeVisit, homeAddress, couponCode, date, timeSlot, notes } = req.body || {};
  const rawItems = Array.isArray(reqServices) && reqServices.length > 0
    ? reqServices
    : (serviceId ? [{ serviceId, size }] : []);
  if (!petName?.trim() || rawItems.length === 0 || !date || !timeSlot) {
    return res.status(400).json({ error: 'Please select at least one service and fill in all required booking fields.' });
  }
  if (rawItems.length > 20) {
    return res.status(400).json({ error: 'You can book up to 20 services in a single appointment.' });
  }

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
    if (!service) return res.status(404).json({ error: 'One or more selected services are not available.' });
    const chosenSize = item?.size || Object.keys(service.prices)[0];
    const itemPrice = service.prices[chosenSize];
    if (typeof itemPrice !== 'number') return res.status(400).json({ error: `Invalid pet size selected for ${service.name}.` });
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
    return res.status(400).json({ error: 'Please select at least one valid service.' });
  }

  const effectiveSched = getCombinedEffectiveSchedule(db.schedule, resolvedItems.map((x) => x.serviceId));
  if (effectiveSched.blockedDates.includes(date)) return res.status(409).json({ error: 'This date is unavailable for the selected service(s).' });
  if (!effectiveSched.timeSlots.includes(timeSlot)) return res.status(400).json({ error: 'Selected time slot is not available for the selected service(s).' });
  if (effectiveSched.blockedSlotsForDate(date).includes(timeSlot)) {
    return res.status(409).json({ error: 'This time slot has been blocked for the selected service(s).' });
  }
  const alreadyBooked = db.bookings.some(
    (b) => b.date === date && b.timeSlot === timeSlot && b.status !== 'cancelled'
  );
  if (alreadyBooked) return res.status(409).json({ error: 'This time slot is already booked. Please choose another.' });

  const isHomeVisit = Boolean(homeVisit);
  const cleanHomeAddress = String(homeAddress || '').trim();
  if (isHomeVisit && !cleanHomeAddress) {
    return res.status(400).json({ error: 'Please enter your home address for Home Visit.' });
  }
  const homeVisitFee = isHomeVisit ? resolvedItems.length * 499 : 0;
  const grossTotal = resolvedItems.reduce((sum, x) => sum + x.price, 0) + homeVisitFee;
  let appliedCouponCode = '';
  let discountAmount = 0;
  let matchedCoupon = null;
  if (couponCode && String(couponCode).trim()) {
    const check = computeCouponDiscount(db, couponCode, grossTotal, 'services');
    if (check.error) return res.status(check.statusCode).json({ error: check.error });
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
  await writeDB(db);
  res.status(201).json(booking);
});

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

// Protected: Create online e-commerce order
app.post('/api/orders', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in or sign up before placing an order.' });
  }
  const { customerName, phone, email, address, deliveryCoords, items, paymentMethod, couponCode } = req.body || {};
  if (!address?.trim()) {
    return res.status(400).json({ error: 'Delivery address is required.' });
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
  if (result.error) return res.status(result.statusCode).json({ error: result.error });
  await writeDB(db);
  res.status(201).json(result.order);
});

// Protected: Customer Cancel Order (blocked once packed / shipped / completed)
app.post('/api/orders/:id/cancel', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) return res.status(401).json({ error: 'Please log in to cancel an order.' });
  const order = db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const isOwner = order.userId === user.id || (order.email && order.email.toLowerCase() === user.email);
  if (!isOwner) return res.status(403).json({ error: 'Not authorized to cancel this order.' });
  if (!['pending', 'processing'].includes(order.status)) {
    return res.status(409).json({ error: `This order cannot be cancelled because it is already "${order.status}".` });
  }
  for (const line of order.items) {
    const prod = db.products.find((p) => p.id === line.productId);
    if (prod) prod.stock += line.qty;
  }
  order.status = 'cancelled';
  await writeDB(db);
  res.json(order);
});

// Cashfree Payment Gateway (Sandbox Dummy Fallback)
app.post('/api/payments/cashfree/create-order', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) return res.status(401).json({ error: 'Please log in before making a payment.' });
  const { address, deliveryCoords, items, couponCode } = req.body || {};
  if (!address?.trim()) return res.status(400).json({ error: 'Delivery address is required.' });
  let subtotal = 0;
  const resolvedItems = [];
  for (const item of Array.isArray(items) ? items : []) {
    const qty = Number(item.qty);
    const prod = db.products.find((p) => p.id === item.productId && p.active !== false);
    if (!prod || !Number.isInteger(qty) || qty <= 0) return res.status(400).json({ error: 'Invalid cart item.' });
    if (prod.stock < qty) return res.status(409).json({ error: `Insufficient stock for ${prod.name}.` });
    const bestOffer = getActiveOfferForProduct(prod, db.offers);
    const unitPrice = bestOffer ? bestOffer.finalPrice : prod.price;
    resolvedItems.push({ productId: prod.id, weight: prod.weight || '', qty, price: unitPrice });
    subtotal += unitPrice * qty;
  }
  if (resolvedItems.length === 0) return res.status(400).json({ error: 'Cart is empty.' });
  let discountAmount = 0;
  if (couponCode) {
    const check = computeCouponDiscount(db, couponCode, subtotal);
    if (check.error) return res.status(check.statusCode).json({ error: check.error });
    discountAmount = check.discountAmount;
  }
  const deliveryInfo = calculateDeliveryFee({
    coords: deliveryCoords,
    paymentMethod: 'Online Payment (Cashfree)',
    items: resolvedItems,
  });
  const amount = Math.max(1, subtotal - discountAmount + (deliveryInfo.fee || 0));
  const cfOrderId = generateId('CF');
  res.json({
    mode: 'sandbox-demo',
    orderId: cfOrderId,
    paymentSessionId: `demo_session_${cfOrderId}`,
    amount,
    message: 'Cashfree Sandbox Demo Mode active (using dummy credentials).',
  });
});

app.post('/api/payments/cashfree/verify', async (req, res) => {
  const db = ensureShape(await readDB());
  const user = getSessionUser(db, req);
  if (!user) return res.status(401).json({ error: 'Not logged in.' });
  const { cfOrderId, status } = req.body || {};
  if (!cfOrderId || status !== 'PAID') {
    return res.status(400).json({ verified: false, error: 'Sandbox payment cancelled.' });
  }
  res.json({ verified: true, paymentRef: `${cfOrderId}-DEMO`, status: 'PAID' });
});

// Contact form inquiry
app.post('/api/contact', async (req, res) => {
  const { name, phone, email, message } = req.body || {};
  if (!name?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'Name and message are required.' });
  }
  const db = ensureShape(await readDB());
  const entry = {
    id: generateId('MSG'),
    name: name.trim(),
    phone: (phone || '').trim(),
    email: (email || '').trim(),
    message: message.trim(),
    createdAt: new Date().toISOString(),
  };
  db.messages.unshift(entry);
  await writeDB(db);
  res.status(201).json(entry);
});

// --- ADMIN ROUTES ---
app.post('/api/admin/login', async (req, res) => {
  const { pin } = req.body || {};
  const db = ensureShape(await readDB());
  const expected = process.env.ADMIN_PIN || db.settings.adminPin || '1234';
  if (!pin || !timingSafeEqual(pin, expected)) {
    return res.status(401).json({ error: 'Incorrect admin PIN.' });
  }
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, (req, res) => {
  const { adminPin: _pin, ...publicSettings } = req.db.settings;
  res.json({
    settings: publicSettings,
    categories: [...req.db.categories].sort((a, b) => a.order - b.order),
    services: req.db.services,
    products: req.db.products,
    orders: req.db.orders,
    bookings: req.db.bookings,
    schedule: req.db.schedule,
    messages: req.db.messages,
    coupons: req.db.coupons,
    offers: req.db.offers,
  });
});

// Admin Coupons CRUD
app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase().replace(/\s+/g, '');
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const discountValue = Number(req.body?.discountValue);
  if (!code || !Number.isFinite(discountValue) || discountValue <= 0) {
    return res.status(400).json({ error: 'Valid coupon code and discount value are required.' });
  }
  if (req.db.coupons.some((c) => (c.code || '').toUpperCase() === code)) {
    return res.status(409).json({ error: `Coupon code "${code}" already exists.` });
  }
  const appliesTo = req.body?.appliesTo === 'shop' || req.body?.appliesTo === 'services' ? req.body.appliesTo : 'both';
  const coupon = {
    id: generateId('cpn'),
    code,
    discountType,
    appliesTo,
    discountValue,
    minOrderAmount: Math.max(0, Number(req.body?.minOrderAmount) || 0),
    maxDiscount: Math.max(0, Number(req.body?.maxDiscount) || 0),
    expiryDate: String(req.body?.expiryDate || '').trim(),
    active: req.body?.active !== false,
    usageCount: 0,
    createdAt: new Date().toISOString(),
  };
  req.db.coupons.unshift(coupon);
  await writeDB(req.db);
  res.status(201).json(coupon);
});

app.put('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
  const coupon = req.db.coupons.find((c) => c.id === req.params.id);
  if (!coupon) return res.status(404).json({ error: 'Coupon not found.' });
  if (req.body.code !== undefined) coupon.code = String(req.body.code).trim().toUpperCase().replace(/\s+/g, '');
  if (req.body.discountType !== undefined) coupon.discountType = req.body.discountType === 'flat' ? 'flat' : 'percent';
  if (req.body.appliesTo !== undefined) {
    coupon.appliesTo = req.body.appliesTo === 'shop' || req.body.appliesTo === 'services' ? req.body.appliesTo : 'both';
  }
  if (req.body.discountValue !== undefined) coupon.discountValue = Math.max(0, Number(req.body.discountValue));
  if (req.body.minOrderAmount !== undefined) coupon.minOrderAmount = Math.max(0, Number(req.body.minOrderAmount) || 0);
  if (req.body.maxDiscount !== undefined) coupon.maxDiscount = Math.max(0, Number(req.body.maxDiscount) || 0);
  if (req.body.expiryDate !== undefined) coupon.expiryDate = String(req.body.expiryDate || '').trim();
  if (req.body.active !== undefined) coupon.active = Boolean(req.body.active);
  await writeDB(req.db);
  res.json(coupon);
});

app.delete('/api/admin/coupons/:id', requireAdmin, async (req, res) => {
  const idx = req.db.coupons.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Coupon not found.' });
  req.db.coupons.splice(idx, 1);
  await writeDB(req.db);
  res.json({ ok: true });
});

// Admin Special Offers CRUD
app.post('/api/admin/offers', requireAdmin, async (req, res) => {
  const title = String(req.body?.title || '').trim();
  if (!title) return res.status(400).json({ error: 'Offer title is required.' });
  const productIds = Array.isArray(req.body?.productIds)
    ? [...new Set(req.body.productIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];
  const discountType = req.body?.discountType === 'flat' ? 'flat' : 'percent';
  const discountValue = Math.max(0, Number(req.body?.discountValue) || 0);
  const offer = {
    id: generateId('ofr'),
    title,
    description: String(req.body?.description || '').trim(),
    badge: String(req.body?.badge || 'Special Offer').trim(),
    discountText: String(req.body?.discountText || '').trim(),
    discountType,
    discountValue,
    productIds,
    couponCode: String(req.body?.couponCode || '').trim().toUpperCase(),
    targetLink: String(req.body?.targetLink || '/shop').trim(),
    validUntil: String(req.body?.validUntil || '').trim(),
    active: req.body?.active !== false,
    createdAt: new Date().toISOString(),
  };
  req.db.offers.unshift(offer);
  await writeDB(req.db);
  res.status(201).json(offer);
});

app.put('/api/admin/offers/:id', requireAdmin, async (req, res) => {
  const offer = req.db.offers.find((o) => o.id === req.params.id);
  if (!offer) return res.status(404).json({ error: 'Offer not found.' });
  for (const f of ['title', 'description', 'badge', 'discountText', 'targetLink', 'validUntil']) {
    if (req.body[f] !== undefined) offer[f] = String(req.body[f] || '').trim();
  }
  if (req.body.discountType !== undefined) offer.discountType = req.body.discountType === 'flat' ? 'flat' : 'percent';
  if (req.body.discountValue !== undefined) offer.discountValue = Math.max(0, Number(req.body.discountValue) || 0);
  if (Array.isArray(req.body.productIds)) {
    offer.productIds = [...new Set(req.body.productIds.map((id) => String(id).trim()).filter(Boolean))];
  }
  if (req.body.couponCode !== undefined) offer.couponCode = String(req.body.couponCode || '').trim().toUpperCase();
  if (req.body.active !== undefined) offer.active = Boolean(req.body.active);
  await writeDB(req.db);
  res.json(offer);
});

app.delete('/api/admin/offers/:id', requireAdmin, async (req, res) => {
  const idx = req.db.offers.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Offer not found.' });
  req.db.offers.splice(idx, 1);
  await writeDB(req.db);
  res.json({ ok: true });
});

// Inventory CRUD (with full product fields & image support)
app.post('/api/admin/products', requireAdmin, async (req, res) => {
  const {
    name, sku, category, pet_type, weight, mfd_date, exp_date,
    price, mrp, stock, badge, brand, description, image_url, image,
  } = req.body || {};
  if (!name?.trim() || Number(price) < 0 || Number(stock) < 0) {
    return res.status(400).json({ error: 'Valid product name, price, and stock are required.' });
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
  req.db.products.unshift(product);
  await writeDB(req.db);
  res.status(201).json(product);
});

app.post('/api/admin/products/bulk', requireAdmin, async (req, res) => {
  const items = Array.isArray(req.body?.products) ? req.body.products : [];
  if (items.length === 0) {
    return res.status(400).json({ error: 'No product rows found in CSV.' });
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
      ? req.db.products.find((p) => (p.sku || '').toLowerCase() === rawSku.toLowerCase())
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
      req.db.products.unshift({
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
  await writeDB(req.db);
  res.status(201).json({ added, updated, skipped });
});

app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const product = req.db.products.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const fields = ['name', 'sku', 'category', 'pet_type', 'weight', 'mfd_date', 'exp_date', 'badge', 'brand', 'description'];
  for (const f of fields) {
    if (req.body[f] !== undefined) product[f] = String(req.body[f]).trim();
  }
  if (req.body.image_url !== undefined || req.body.image !== undefined) {
    const resolvedImg = String(req.body.image_url ?? req.body.image ?? '').trim();
    product.image_url = resolvedImg;
    product.image = resolvedImg;
  }
  if (req.body.price !== undefined) product.price = Math.max(0, Number(req.body.price));
  if (req.body.mrp !== undefined) product.mrp = req.body.mrp === '' ? 0 : Math.max(0, Number(req.body.mrp));
  if (req.body.stock !== undefined) product.stock = Math.max(0, Number(req.body.stock));
  if (req.body.active !== undefined) product.active = Boolean(req.body.active);

  await writeDB(req.db);
  res.json(product);
});

app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
  const idx = req.db.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Product not found.' });
  req.db.products.splice(idx, 1);
  await writeDB(req.db);
  res.json({ ok: true });
});

app.post('/api/admin/offline-sale', requireAdmin, async (req, res) => {
  const { customerName, phone, items, paymentMethod } = req.body || {};
  const result = buildOrder(req.db, {
    source: 'offline',
    customerName: customerName || 'Walk-in Store Customer',
    phone,
    items,
    paymentMethod: paymentMethod || 'Store Cash / UPI',
    status: 'completed',
  });
  if (result.error) return res.status(result.statusCode).json({ error: result.error });
  await writeDB(req.db);
  res.status(201).json(result.order);
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const order = req.db.orders.find((o) => o.id === req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });

  const nextStatus = req.body?.status;
  if (!['pending', 'processing', 'packed', 'shipped', 'completed', 'cancelled'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  if (order.status !== 'cancelled' && nextStatus === 'cancelled') {
    for (const line of order.items) {
      const prod = req.db.products.find((p) => p.id === line.productId);
      if (prod) prod.stock += line.qty;
    }
  }
  order.status = nextStatus;
  await writeDB(req.db);
  res.json(order);
});

app.patch('/api/admin/bookings/:id', requireAdmin, async (req, res) => {
  const booking = req.db.bookings.find((b) => b.id === req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  const nextStatus = req.body?.status;
  if (!['pending', 'confirmed', 'completed', 'cancelled'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }
  booking.status = nextStatus;
  await writeDB(req.db);
  res.json(booking);
});

app.put('/api/admin/settings/media', requireAdmin, async (req, res) => {
  if (req.body?.siteImages && typeof req.body.siteImages === 'object') {
    req.db.settings.siteImages = {
      ...req.db.settings.siteImages,
      ...Object.fromEntries(
        Object.entries(req.body.siteImages).map(([k, v]) => [k, String(v || '').trim()])
      ),
    };
  }
  if (req.body?.promoBanner && typeof req.body.promoBanner === 'object') {
    req.db.settings.promoBanner = {
      enabled: Boolean(req.body.promoBanner.enabled),
      image: String(req.body.promoBanner.image || '').trim(),
      productId: String(req.body.promoBanner.productId || '').trim(),
    };
  }
  if (req.body?.codMaxDistanceKm !== undefined) {
    const parsedKm = Number(req.body.codMaxDistanceKm);
    if (Number.isFinite(parsedKm) && parsedKm >= 1 && parsedKm <= 500) {
      req.db.settings.codMaxDistanceKm = Math.round(parsedKm * 10) / 10;
    }
  }
  if (Array.isArray(req.body?.shopCategories)) {
    req.db.settings.shopCategories = req.body.shopCategories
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
  await writeDB(req.db);
  res.json({
    siteImages: req.db.settings.siteImages,
    promoBanner: req.db.settings.promoBanner,
    codMaxDistanceKm: req.db.settings.codMaxDistanceKm ?? 30,
    shopCategories: req.db.settings.shopCategories || null,
  });
});

app.post('/api/admin/categories', requireAdmin, async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim();
  const image = String(req.body?.image || '').trim();
  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat';
  const id = req.db.categories.some((c) => c.id === slug) ? generateId('cat') : slug;
  const maxOrder = req.db.categories.reduce((m, c) => Math.max(m, Number(c.order) || 0), 0);
  const rawSubs = Array.isArray(req.body?.subCategories)
    ? req.body.subCategories
    : String(req.body?.subCategories || '').split(',');
  const subCategories = rawSubs
    .map((s) => (typeof s === 'string' ? s.trim() : String(s?.name || '').trim()))
    .filter(Boolean)
    .map((subName) => ({
      id: subName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || generateId('sub'),
      name: subName,
    }));
  const cat = { id, name, description, image, order: maxOrder + 1, subCategories };
  req.db.categories.push(cat);
  await writeDB(req.db);
  res.status(201).json(cat);
});

app.post('/api/admin/categories/:id/subcategories', requireAdmin, async (req, res) => {
  const cat = req.db.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Sub-category name is required.' });
  if (!Array.isArray(cat.subCategories)) cat.subCategories = [];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sub';
  const id = cat.subCategories.some((s) => s.id === slug) ? generateId('sub') : slug;
  const sub = { id, name };
  cat.subCategories.push(sub);
  await writeDB(req.db);
  res.status(201).json(sub);
});

app.put('/api/admin/categories/:id/subcategories/:subId', requireAdmin, async (req, res) => {
  const cat = req.db.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  if (!Array.isArray(cat.subCategories)) cat.subCategories = [];
  const sub = cat.subCategories.find((s) => s.id === req.params.subId);
  if (!sub) return res.status(404).json({ error: 'Sub-category not found.' });
  if (req.body.name !== undefined) sub.name = String(req.body.name).trim();
  await writeDB(req.db);
  res.json(sub);
});

app.delete('/api/admin/categories/:id/subcategories/:subId', requireAdmin, async (req, res) => {
  const cat = req.db.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  if (!Array.isArray(cat.subCategories)) cat.subCategories = [];
  const idx = cat.subCategories.findIndex((s) => s.id === req.params.subId);
  if (idx === -1) return res.status(404).json({ error: 'Sub-category not found.' });
  cat.subCategories.splice(idx, 1);
  for (const srv of req.db.services) {
    if (srv.categoryId === cat.id && srv.subCategoryId === req.params.subId) {
      srv.subCategoryId = '';
    }
  }
  await writeDB(req.db);
  res.json({ ok: true });
});

app.put('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  const cat = req.db.categories.find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });
  if (req.body.name !== undefined) cat.name = String(req.body.name).trim();
  if (req.body.description !== undefined) cat.description = String(req.body.description).trim();
  if (req.body.image !== undefined) cat.image = String(req.body.image).trim();
  await writeDB(req.db);
  res.json(cat);
});

app.delete('/api/admin/categories/:id', requireAdmin, async (req, res) => {
  const idx = req.db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Category not found.' });
  req.db.categories.splice(idx, 1);
  req.db.services = req.db.services.filter((s) => s.categoryId !== req.params.id);
  await writeDB(req.db);
  res.json({ ok: true });
});

app.post('/api/admin/services', requireAdmin, async (req, res) => {
  const { categoryId, subCategoryId, name, description, pricingType, prices, durationMinutes } = req.body || {};
  if (!categoryId || !name?.trim() || !prices || Object.keys(prices).length === 0) {
    return res.status(400).json({ error: 'Category, service name, and prices are required.' });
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
  req.db.services.push(service);
  await writeDB(req.db);
  res.status(201).json(service);
});

app.put('/api/admin/services/:id', requireAdmin, async (req, res) => {
  const service = req.db.services.find((s) => s.id === req.params.id);
  if (!service) return res.status(404).json({ error: 'Service not found.' });

  if (req.body.name !== undefined) service.name = String(req.body.name).trim();
  if (req.body.categoryId !== undefined) service.categoryId = req.body.categoryId;
  if (req.body.subCategoryId !== undefined) service.subCategoryId = String(req.body.subCategoryId || '').trim();
  if (req.body.description !== undefined) service.description = String(req.body.description).trim();
  if (req.body.pricingType !== undefined) service.pricingType = req.body.pricingType;
  if (req.body.durationMinutes !== undefined) service.durationMinutes = Number(req.body.durationMinutes);
  if (req.body.active !== undefined) service.active = Boolean(req.body.active);
  if (req.body.prices && typeof req.body.prices === 'object') {
    const cleanPrices = {};
    for (const [k, v] of Object.entries(req.body.prices)) {
      if (k.trim()) cleanPrices[k.trim()] = Math.max(0, Number(v));
    }
    service.prices = cleanPrices;
  }

  await writeDB(req.db);
  res.json(service);
});

app.delete('/api/admin/services/:id', requireAdmin, async (req, res) => {
  const idx = req.db.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Service not found.' });
  req.db.services.splice(idx, 1);
  await writeDB(req.db);
  res.json({ ok: true });
});

function ensurePerServiceEntry(schedule, serviceId) {
  if (!schedule.blockedSlots || typeof schedule.blockedSlots !== 'object') schedule.blockedSlots = {};
  if (!schedule.blockedSlots[PER_SERVICE_KEY] || typeof schedule.blockedSlots[PER_SERVICE_KEY] !== 'object') {
    schedule.blockedSlots[PER_SERVICE_KEY] = {};
  }
  const map = schedule.blockedSlots[PER_SERVICE_KEY];
  if (!map[serviceId]) {
    map[serviceId] = {
      timeSlots: [...(schedule.timeSlots || [])],
      blockedDates: [],
      blockedSlots: {},
    };
  }
  return map[serviceId];
}

app.post('/api/admin/schedule/slots', requireAdmin, async (req, res) => {
  const slot = req.body?.slot?.trim();
  const scopeId = String(req.body?.serviceId || '').trim();
  const isScoped = scopeId && scopeId !== 'global';
  if (!slot) return res.status(400).json({ error: 'Time slot label is required.' });
  if (isScoped) {
    const entry = ensurePerServiceEntry(req.db.schedule, scopeId);
    if (!Array.isArray(entry.timeSlots)) entry.timeSlots = [...(req.db.schedule.timeSlots || [])];
    if (!entry.timeSlots.includes(slot)) {
      entry.timeSlots.push(slot);
      await writeDB(req.db);
    }
  } else if (!req.db.schedule.timeSlots.includes(slot)) {
    req.db.schedule.timeSlots.push(slot);
    await writeDB(req.db);
  }
  res.json(req.db.schedule);
});

app.delete('/api/admin/schedule/slots', requireAdmin, async (req, res) => {
  const slot = req.body?.slot?.trim();
  const scopeId = String(req.body?.serviceId || '').trim();
  if (scopeId && scopeId !== 'global') {
    const entry = ensurePerServiceEntry(req.db.schedule, scopeId);
    entry.timeSlots = (entry.timeSlots || []).filter((s) => s !== slot);
  } else {
    req.db.schedule.timeSlots = req.db.schedule.timeSlots.filter((s) => s !== slot);
  }
  await writeDB(req.db);
  res.json(req.db.schedule);
});

app.post('/api/admin/schedule/block-date', requireAdmin, async (req, res) => {
  const { date, blocked, serviceId } = req.body || {};
  if (!date) return res.status(400).json({ error: 'Date is required.' });
  const scopeId = String(serviceId || '').trim();
  if (scopeId && scopeId !== 'global') {
    const entry = ensurePerServiceEntry(req.db.schedule, scopeId);
    const set = new Set(Array.isArray(entry.blockedDates) ? entry.blockedDates : []);
    if (blocked) set.add(date);
    else set.delete(date);
    entry.blockedDates = [...set].sort();
  } else {
    const set = new Set(req.db.schedule.blockedDates);
    if (blocked) set.add(date);
    else set.delete(date);
    req.db.schedule.blockedDates = [...set].sort();
  }
  await writeDB(req.db);
  res.json(req.db.schedule);
});

app.post('/api/admin/schedule/block-slot', requireAdmin, async (req, res) => {
  const { date, timeSlot, blocked, serviceId } = req.body || {};
  if (!date || !timeSlot) return res.status(400).json({ error: 'Date and time slot are required.' });
  const scopeId = String(serviceId || '').trim();
  if (scopeId && scopeId !== 'global') {
    const entry = ensurePerServiceEntry(req.db.schedule, scopeId);
    if (!entry.blockedSlots || typeof entry.blockedSlots !== 'object') entry.blockedSlots = {};
    const current = new Set(entry.blockedSlots[date] || []);
    if (blocked) current.add(timeSlot);
    else current.delete(timeSlot);
    if (current.size === 0) delete entry.blockedSlots[date];
    else entry.blockedSlots[date] = [...current];
  } else {
    const current = new Set(req.db.schedule.blockedSlots[date] || []);
    if (blocked) current.add(timeSlot);
    else current.delete(timeSlot);
    if (current.size === 0) delete req.db.schedule.blockedSlots[date];
    else req.db.schedule.blockedSlots[date] = [...current];
  }
  await writeDB(req.db);
  res.json(req.db.schedule);
});

app.post('/api/admin/schedule/reset-service', requireAdmin, async (req, res) => {
  const scopeId = String(req.body?.serviceId || '').trim();
  if (scopeId && req.db.schedule.blockedSlots?.[PER_SERVICE_KEY]?.[scopeId]) {
    delete req.db.schedule.blockedSlots[PER_SERVICE_KEY][scopeId];
    if (Object.keys(req.db.schedule.blockedSlots[PER_SERVICE_KEY]).length === 0) {
      delete req.db.schedule.blockedSlots[PER_SERVICE_KEY];
    }
    await writeDB(req.db);
  }
  res.json(req.db.schedule);
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`AlphaTails server running on http://localhost:${PORT}`);
});
