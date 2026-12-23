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
  return apiRequest('/api/storefront', { cache: 'no-store' });
}

export function authSignup(payload) {
  return apiRequest('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authLogin(payload) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function authMe(token) {
  return apiRequest('/api/auth/me', {
    headers: { 'x-auth-token': token },
  });
}

export function authLogout(token) {
  return apiRequest('/api/auth/logout', {
    method: 'POST',
    headers: { 'x-auth-token': token },
  });
}

export function deleteAccount(token) {
  return apiRequest('/api/auth/me', {
    method: 'DELETE',
    headers: { 'x-auth-token': token },
  });
}

export function createBooking(payload, token) {
  return apiRequest('/api/bookings', {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: JSON.stringify(payload),
  });
}

export function createOrder(payload, token) {
  return apiRequest('/api/orders', {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: JSON.stringify(payload),
  });
}

export function sendContactMessage(payload) {
  return apiRequest('/api/contact', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function validateCoupon(code, subtotal) {
  return apiRequest('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code, subtotal }),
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
