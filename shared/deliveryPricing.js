// AlphaTails Delivery Fee Configuration (single source of truth)
// Origin: 18-2-268/12, Abbanna Colony Rd, opp. sonovision, Korlagunta, Tirupati, Andhra Pradesh 517501
export const STORE_COORDS = {
  lat: 13.6369875,
  lng: 79.425304,
};

export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // 1 decimal place
}

// Parse product weight strings like "500ml", "3kg", "150g", "1.5 kg" into kg.
export function parseWeightToKg(weightStr) {
  const raw = String(weightStr || '').trim().toLowerCase();
  if (!raw) return 0.5;
  const match = raw.match(/([\d.]+)\s*(kg|kgs|g|gm|gms|gram|grams|ml|l|ltr|litre)?/);
  if (!match) return 0.5;
  const val = Number(match[1]);
  if (!Number.isFinite(val) || val <= 0) return 0.5;
  const unit = match[2] || 'g';
  if (unit === 'kg' || unit === 'kgs' || unit === 'l' || unit === 'ltr' || unit === 'litre') {
    return val;
  }
  return val / 1000;
}

// Extra packaging weight added for cardboard box during courier shipping (kg)
export const PACKAGING_WEIGHT_KG = 2;

export function getTotalWeightKg(items = []) {
  if (!Array.isArray(items) || items.length === 0) return 0.5;
  let total = 0;
  for (const item of items) {
    const qty = Math.max(1, Number(item?.qty) || 1);
    total += parseWeightToKg(item?.weight) * qty;
  }
  return Math.max(0.5, Math.round(total * 100) / 100);
}

export function calculateDeliveryFee({ coords, paymentMethod, items = [], storeCoords = STORE_COORDS }) {
  if (paymentMethod === 'Store Pickup') {
    return { fee: 0, distanceKm: 0, mode: 'pickup', label: 'Free (Store Pickup)', ready: true };
  }
  if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng ?? coords.lon))) {
    return { fee: 0, distanceKm: null, mode: 'pending', label: 'Select location to calculate', ready: false };
  }

  const lat = Number(coords.lat);
  const lng = Number(coords.lng ?? coords.lon);
  const distanceKm = haversineDistanceKm(storeCoords.lat, storeCoords.lng, lat, lng);

  // 1) Local Hyperlocal (0 - 25 km): Rapido Bike Taxi model
  //    Base ₹25 (first 2 km) + ₹6/km up to 25 km
  if (distanceKm <= 25) {
    const extraKm = Math.max(0, Math.ceil(distanceKm - 2));
    const fee = 25 + extraKm * 6;
    return {
      fee,
      distanceKm,
      mode: 'bike',
      label: `${distanceKm} km • Bike Delivery (Rapido rate)`,
      ready: true,
    };
  }

  // 2) Extended Nearby Zone (25 - 50 km): Local Express
  //    ₹163 (25 km fare) + ₹3/km up to 50 km (max ₹238)
  if (distanceKm <= 50) {
    const extraKm = Math.ceil(distanceKm - 25);
    const fee = 163 + extraKm * 3;
    return {
      fee,
      distanceKm,
      mode: 'express',
      label: `${distanceKm} km • Local Express Delivery`,
      ready: true,
    };
  }

  // 3) Outstation Courier (> 50 km): DTDC / Delhivery / Professional Courier model
  //    Weight-based: product weight + 2 kg cardboard box packaging buffer
  //    ₹60 for first 0.5 kg + ₹30 per additional 0.5 kg
  const itemsWeightKg = getTotalWeightKg(items);
  const totalWeightKg = Math.round((itemsWeightKg + PACKAGING_WEIGHT_KG) * 100) / 100;
  const slabs = Math.max(1, Math.ceil(totalWeightKg / 0.5));
  const fee = 60 + (slabs - 1) * 30;
  return {
    fee,
    distanceKm,
    itemsWeightKg,
    packagingWeightKg: PACKAGING_WEIGHT_KG,
    weightKg: totalWeightKg,
    mode: 'courier',
    label: `${distanceKm} km • Courier (DTDC / Delhivery • ${totalWeightKg} kg incl. ${PACKAGING_WEIGHT_KG} kg box)`,
    ready: true,
  };
}
