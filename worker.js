import { onRequest as handleApi } from './functions/api/[[route]].js';

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://maps.googleapis.com https://static.cloudflareinsights.com https://sdk.cashfree.com; style-src 'self' https://fonts.googleapis.com; style-src-attr 'unsafe-inline'; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; connect-src 'self' https://nominatim.openstreetmap.org https://photon.komoot.io https://maps.googleapis.com https://maps.gstatic.com https://cloudflareinsights.com https://api.cashfree.com https://sandbox.cashfree.com https://payments.cashfree.com https://sdk.cashfree.com; frame-src https://maps.google.com https://www.google.com https://payments.cashfree.com https://payments-test.cashfree.com https://sandbox.cashfree.com https://api.cashfree.com https://sdk.cashfree.com; object-src 'none'; base-uri 'self'; form-action 'self' https://payments.cashfree.com https://payments-test.cashfree.com https://sandbox.cashfree.com https://api.cashfree.com; frame-ancestors 'none'; upgrade-insecure-requests",
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=(self "https://sdk.cashfree.com" "https://payments.cashfree.com" "https://payments-test.cashfree.com")',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-XSS-Protection': '1; mode=block',
};

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';

    // Force HTTPS for all production traffic
    if (!isLocal && url.protocol === 'http:') {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname.startsWith('/api/')) {
      const apiRes = await handleApi({ request, env, ctx, waitUntil: (p) => ctx.waitUntil(p) });
      return withSecurityHeaders(apiRes);
    }

    const assetRes = await env.ASSETS.fetch(request);
    return withSecurityHeaders(assetRes);
  },
};
