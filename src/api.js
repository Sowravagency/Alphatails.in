export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}/-`;
}

export async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchStorefront() {
  return apiRequest('/api/storefront');
}

export function createBooking(payload) {
  return apiRequest('/api/bookings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createOrder(payload) {
  return apiRequest('/api/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function sendContactMessage(payload) {
  return apiRequest('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function adminRequest(pin, url, options = {}) {
  return apiRequest(url, {
    ...options,
    headers: {
      'x-admin-pin': pin,
      ...(options.headers || {}),
    },
  });
}
