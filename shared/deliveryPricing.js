// AlphaTails Delivery Fee Configuration (single source of truth)
// Update STORE_COORDS to your exact shop latitude & longitude from Google Maps.
export const STORE_COORDS = {
  lat: 12.9716,
  lng: 77.5946,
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

export function calculateDeliveryFee({ coords, paymentMethod, storeCoords = STORE_COORDS }) {
  if (paymentMethod === 'Store Pickup') {
    return { fee: 0, distanceKm: 0, label: 'Free (Store Pickup)', ready: true };
  }
  if (!coords || !Number.isFinite(Number(coords.lat)) || !Number.isFinite(Number(coords.lng ?? coords.lon))) {
    return { fee: 0, distanceKm: null, label: 'Select location to calculate', ready: false };
  }
  const lat = Number(coords.lat);
  const lng = Number(coords.lng ?? coords.lon);
  const distanceKm = haversineDistanceKm(storeCoords.lat, storeCoords.lng, lat, lng);

  let fee = 0;
  if (distanceKm <= 2) {
    fee = 30;
  } else if (distanceKm <= 5) {
    fee = 50;
  } else if (distanceKm <= 10) {
    fee = 80;
  } else {
    const extraKm = Math.ceil(distanceKm - 10);
    fee = 80 + extraKm * 10;
  }

  return {
    fee,
    distanceKm,
    label: `${distanceKm} km from store`,
    ready: true,
  };
}
