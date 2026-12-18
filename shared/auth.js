export const ADMIN_EMAIL = 'alphatails.support@gmail.com';

export async function hashPassword(password, salt = null) {
  const actualSalt = salt || crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  const enc = new TextEncoder();
  const data = enc.encode(`${actualSalt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hashHex = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${actualSalt}:${hashHex}`;
}

export async function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt] = stored.split(':');
  const candidate = await hashPassword(password, salt);
  return timingSafeEqual(candidate, stored);
}

export function timingSafeEqual(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  const len = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < len; i++) {
    diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
  }
  return diff === 0;
}

export function generateToken() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    createdAt: user.createdAt,
  };
}
