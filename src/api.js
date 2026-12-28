export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}/-`;
}

export async function apiRequest(url, options = {}) {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 15000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      ...options,
      signal: options.signal || controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please check your connection and try again.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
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

export function authForgotPassword(email) {
  return apiRequest('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function authResetPassword(payload) {
  return apiRequest('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function cancelOrder(orderId, token) {
  return apiRequest(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
  });
}

export function createCashfreeOrder(payload, token) {
  return apiRequest('/api/payments/cashfree/create-order', {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: JSON.stringify(payload),
  });
}

export function verifyCashfreePayment(payload, token) {
  return apiRequest('/api/payments/cashfree/verify', {
    method: 'POST',
    headers: token ? { 'x-auth-token': token } : {},
    body: JSON.stringify(payload),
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

export function validateCoupon(code, subtotal, scope = '') {
  return apiRequest('/api/coupons/validate', {
    method: 'POST',
    body: JSON.stringify({ code, subtotal, scope }),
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
