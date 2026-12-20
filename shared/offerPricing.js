export function getActiveOfferForProduct(product, offers) {
  if (!product || !Array.isArray(offers) || offers.length === 0) return null;
  const today = new Date().toISOString().slice(0, 10);
  let best = null;
  for (const offer of offers) {
    if (!offer || offer.active === false) continue;
    if (offer.validUntil && offer.validUntil < today) continue;
    const ids = Array.isArray(offer.productIds) ? offer.productIds : [];
    if (!ids.includes(product.id)) continue;
    const val = Number(offer.discountValue) || 0;
    if (val <= 0) continue;
    const basePrice = Number(product.price) || 0;
    const discount = offer.discountType === 'flat'
      ? Math.min(basePrice, val)
      : Math.min(basePrice, Math.round((basePrice * val) / 100));
    const finalPrice = Math.max(0, basePrice - discount);
    if (!best || finalPrice < best.finalPrice) {
      best = { offer, discount, finalPrice, originalPrice: basePrice };
    }
  }
  return best;
}

export function getOfferLabel(offer) {
  if (!offer) return '';
  if (offer.discountText) return offer.discountText;
  const val = Number(offer.discountValue) || 0;
  if (val <= 0) return '';
  return offer.discountType === 'flat' ? `₹${val} OFF` : `${val}% OFF`;
}
