/**
 * Code-only Festival Theme Switch (NOT editable from the Admin Panel).
 *
 * To turn decorations ON:  set enabled: true and choose a theme.
 * To turn decorations OFF: set enabled: false (or theme: 'none').
 *
 * Available themes:
 *   - 'christmas'  (Twinkling string lights, gentle snowfall, festive greeting bar)
 *   - 'newyear'    (Gold confetti sparkles & New Year greeting bar)
 *   - 'diwali'     (Warm golden lights & marigold glow greeting bar)
 *   - 'holi'       (Colorful festive ribbon & floating dots)
 */
export const FESTIVAL_CONFIG = {
  enabled: true,
  theme: 'christmas',
  showGreetingBar: true,
};

export const FESTIVAL_MESSAGES = {
  christmas: 'Merry Christmas from AlphaTails! Warm paws, cozy baths & holiday cheer.',
  newyear: 'Happy New Year from AlphaTails! Wishing your pets a healthy, joyful year ahead.',
  diwali: 'Happy Diwali from AlphaTails! Keep pets calm, cozy & safe this festive season.',
  holi: 'Happy Holi from AlphaTails! Use gentle pet-safe shampoos after the celebrations.',
};
