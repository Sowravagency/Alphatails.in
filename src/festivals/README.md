# AlphaTails Festival Decorations (`src/festivals/`)

Code-only festival theme folder — **not editable from the Admin Panel**.

## Files
- **`config.js`** — Turn decorations ON/OFF (`enabled: true/false`), switch festival (`'christmas' | 'newyear' | 'diwali' | 'holi'`), and toggle greeting bar / snowfall / ornaments.
- **`FestivalDecor.jsx`** — Inline SVG Santa hats, reindeer, jingle bells, twinkling string lights, greeting bar, and falling particles.
- **`festival.css`** — Pure GPU-composited CSS animations (`transform` + `opacity`) so the website stays fast.

## Quick Toggle
Open `src/festivals/config.js` and change `enabled: false` to turn everything off.
