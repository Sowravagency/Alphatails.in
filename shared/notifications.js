// ============================================================================
// AlphaTails — Non-blocking Order & Booking Notification Helper
// Supports:
//  1. Email via Resend (Customer confirmation + Owner alert)
//  2. Instant Owner Telegram Alert (TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID)
//  3. Instant Owner SMS / WhatsApp via Twilio
//     (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM + OWNER_PHONE)
//  4. Instant Owner WhatsApp via CallMeBot (CALLMEBOT_PHONE + CALLMEBOT_APIKEY)
// ============================================================================

function esc(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inr(n) {
  return `₹${Number(n || 0).toLocaleString('en-IN')}/-`;
}

function extractEmail(raw) {
  const s = String(raw || '').trim();
  const match = s.match(/<([^>]+)>/);
  return (match ? match[1] : s).trim().toLowerCase();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sendResendEmail(env, { to, subject, html }) {
  const apiKey = String(env.EMAIL_API_KEY || '').trim();
  const recipient = Array.isArray(to) ? to.map(extractEmail).filter(Boolean) : [extractEmail(to)].filter(Boolean);
  if (!apiKey || recipient.length === 0) return false;
  const from = String(env.EMAIL_FROM || 'AlphaTails <noreply@alphatails.in>').trim();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: recipient, subject, html }),
      });
      if (res.ok) return true;
      if (res.status === 429 && attempt === 0) {
        await sleep(800);
        continue;
      }
      console.error('Resend email failed:', res.status, await res.text().catch(() => ''));
      return false;
    } catch (err) {
      if (attempt === 0) {
        await sleep(500);
        continue;
      }
      console.error('Resend email error:', err?.message || err);
      return false;
    }
  }
  return false;
}

async function sendTelegramAlert(env, text) {
  const token = String(env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
  }).catch(() => {});
}

async function sendTwilioAlert(env, text) {
  const sid = String(env.TWILIO_ACCOUNT_SID || '').trim();
  const auth = String(env.TWILIO_AUTH_TOKEN || '').trim();
  const from = String(env.TWILIO_FROM || '').trim();
  const to = String(env.OWNER_PHONE || env.TWILIO_TO || '').trim();
  if (!sid || !auth || !from || !to) return;
  const body = new URLSearchParams({ From: from, To: to, Body: text });
  await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${sid}:${auth}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  }).catch(() => {});
}

async function sendCallMeBotAlert(env, text) {
  const phone = String(env.CALLMEBOT_PHONE || '').trim();
  const apiKey = String(env.CALLMEBOT_APIKEY || '').trim();
  if (!phone || !apiKey) return;
  const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;
  await fetch(url).catch(() => {});
}

async function sendOwnerInstantAlerts(env, text) {
  await Promise.allSettled([
    sendTelegramAlert(env, text),
    sendTwilioAlert(env, text),
    sendCallMeBotAlert(env, text),
  ]);
}

export async function notifyBookingCreated(env, db, booking) {
  const ownerEmail = extractEmail(env.OWNER_EMAIL || db?.settings?.email || 'alphatails.support@gmail.com');
  const summaryText = [
    `🐾 NEW BOOKING — ${booking.id}`,
    `Customer: ${booking.customerName}`,
    `Phone: ${booking.phone || 'N/A'}`,
    `Pet: ${booking.petName}${booking.petBreed ? ` (${booking.petBreed})` : ''}`,
    `Service(s): ${booking.serviceName}`,
    `Size: ${booking.size || 'Standard'}`,
    `When: ${booking.date} at ${booking.timeSlot}`,
    `Total: ${inr(booking.price)}`,
    booking.notes ? `Notes: ${booking.notes}` : '',
  ].filter(Boolean).join('\n');

  const customerHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;">
      <h2 style="color:#123b36;margin:0 0 8px;">We Have Received Your Booking!</h2>
      <p style="color:#334155;font-size:15px;line-height:1.5;margin:0 0 16px;">Hi ${esc(booking.customerName)}, thank you for choosing <strong>AlphaTails</strong>. We have received your appointment request and our team will review it shortly.</p>
      <div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:10px;padding:14px;font-size:14px;color:#0f172a;line-height:1.7;">
        <div><strong>Booking ID:</strong> ${esc(booking.id)}</div>
        <div><strong>Pet:</strong> ${esc(booking.petName)}${booking.petBreed ? ` (${esc(booking.petBreed)})` : ''}</div>
        <div><strong>Service(s):</strong> ${esc(booking.serviceName)}</div>
        <div><strong>Size / Option:</strong> ${esc(booking.size || 'Standard')}</div>
        <div><strong>Date & Time:</strong> ${esc(booking.date)} at ${esc(booking.timeSlot)}</div>
        <div><strong>Estimated Total:</strong> ${esc(inr(booking.price))}</div>
      </div>
      <p style="color:#334155;font-size:14px;line-height:1.5;margin:16px 0 12px;">
        To check your live booking status anytime, please visit your profile under <strong>My Account → Bookings</strong>.
      </p>
      <div style="margin:0 0 18px;">
        <a href="https://alphatails.in/account" style="display:inline-block;background:#123b36;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px;">Check Booking Status in My Profile</a>
      </div>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
      <p style="color:#64748b;font-size:13px;margin:0;">Need to reschedule or have a question? Call us at <strong>+91 73960 54974</strong>.</p>
      <p style="color:#94a3b8;font-size:12px;margin:8px 0 0;">Warm regards,<br />Team AlphaTails · Tirupati</p>
    </div>`;

  const ownerHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;">
      <h2 style="color:#123b36;margin:0 0 10px;">New Service Booking: ${esc(booking.id)}</h2>
      <pre style="white-space:pre-wrap;font-family:inherit;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;font-size:14px;line-height:1.6;margin:0;">${esc(summaryText)}</pre>
    </div>`;

  // Run instant owner alerts in parallel, and send Resend emails sequentially
  // to stay well under Resend's per-second rate limit (avoids dropped emails).
  await Promise.allSettled([
    sendOwnerInstantAlerts(env, summaryText),
    (async () => {
      if (ownerEmail) {
        await sendResendEmail(env, {
          to: ownerEmail,
          subject: `New Booking ${booking.id} — ${booking.petName} (${booking.date})`,
          html: ownerHtml,
        });
      }
      const customerEmail = extractEmail(booking.email);
      if (customerEmail && customerEmail !== ownerEmail) {
        await sleep(600);
        await sendResendEmail(env, {
          to: customerEmail,
          subject: `We Have Received Your Booking — ${booking.id}`,
          html: customerHtml,
        });
      }
    })(),
  ]);
}

export async function notifyOrderCreated(env, db, order) {
  const ownerEmail = extractEmail(env.OWNER_EMAIL || db?.settings?.email || 'alphatails.support@gmail.com');
  const itemsLines = (order.items || []).map((i) => `• ${i.name} × ${i.qty} — ${inr(i.price * i.qty)}`).join('\n');
  const summaryText = [
    `🛍️ NEW ORDER — ${order.id}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.phone || 'N/A'}`,
    `Payment: ${order.paymentMethod || 'N/A'}`,
    `Address: ${order.address || 'Store Pickup'}`,
    `Items:\n${itemsLines}`,
    `Subtotal: ${inr(order.subtotal)}`,
    order.discountAmount > 0 ? `Discount: -${inr(order.discountAmount)}` : '',
    `Delivery Fee: ${order.deliveryFee > 0 ? inr(order.deliveryFee) : 'FREE'}`,
    `Grand Total: ${inr(order.total)}`,
  ].filter(Boolean).join('\n');

  const itemsHtml = (order.items || [])
    .map((i) => `<li>${esc(i.name)} × ${esc(i.qty)} — <strong>${esc(inr(i.price * i.qty))}</strong></li>`)
    .join('');

  const customerHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;">
      <h2 style="color:#123b36;margin:0 0 8px;">We Have Received Your Order!</h2>
      <p style="color:#334155;font-size:15px;line-height:1.5;margin:0 0 16px;">Hi ${esc(order.customerName)}, thank you for shopping with <strong>AlphaTails</strong>. We have received your order and our team is preparing it for you.</p>
      <div style="background:#f0fdfa;border:1px solid #ccfbf1;border-radius:10px;padding:14px;font-size:14px;color:#0f172a;line-height:1.6;">
        <div><strong>Order ID:</strong> ${esc(order.id)}</div>
        <div><strong>Payment:</strong> ${esc(order.paymentMethod || 'N/A')}</div>
        <div><strong>Address:</strong> ${esc(order.address || 'Store Pickup')}</div>
        <ul style="margin:8px 0 8px 18px;padding:0;">${itemsHtml}</ul>
        ${order.discountAmount > 0 ? `<div><strong>Discount:</strong> -${esc(inr(order.discountAmount))}</div>` : ''}
        <div><strong>Delivery Fee:</strong> ${order.deliveryFee > 0 ? esc(inr(order.deliveryFee)) : 'FREE'}</div>
        <div style="font-size:16px;margin-top:6px;"><strong>Grand Total: ${esc(inr(order.total))}</strong></div>
      </div>
      <p style="color:#334155;font-size:14px;line-height:1.5;margin:16px 0 12px;">
        To check your live order status and updates anytime, please visit your profile under <strong>My Account → Orders</strong>.
      </p>
      <div style="margin:0 0 18px;">
        <a href="https://alphatails.in/account" style="display:inline-block;background:#123b36;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:8px;">Check Order Status in My Profile</a>
      </div>
      <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0;" />
      <p style="color:#64748b;font-size:13px;margin:0;">Questions about your order? Call us at <strong>+91 73960 54974</strong>.</p>
      <p style="color:#94a3b8;font-size:12px;margin:8px 0 0;">Warm regards,<br />Team AlphaTails · Tirupati</p>
    </div>`;

  const ownerHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:520px;margin:0 auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;">
      <h2 style="color:#123b36;margin:0 0 10px;">New Order: ${esc(order.id)} (${esc(inr(order.total))})</h2>
      <pre style="white-space:pre-wrap;font-family:inherit;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;font-size:14px;line-height:1.6;margin:0;">${esc(summaryText)}</pre>
    </div>`;

  await Promise.allSettled([
    sendOwnerInstantAlerts(env, summaryText),
    (async () => {
      if (ownerEmail) {
        await sendResendEmail(env, {
          to: ownerEmail,
          subject: `New Order ${order.id} — ${inr(order.total)}`,
          html: ownerHtml,
        });
      }
      const customerEmail = extractEmail(order.email);
      if (customerEmail && customerEmail !== ownerEmail) {
        await sleep(600);
        await sendResendEmail(env, {
          to: customerEmail,
          subject: `We Have Received Your Order — ${order.id}`,
          html: customerHtml,
        });
      }
    })(),
  ]);
}
