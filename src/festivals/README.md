# AlphaTails Festival Decorations (`src/festivals/`)

Code-only festival theme folder — **not editable from the Admin Panel**.

## Files
- **`generate_decor.py`** — Python script that parametrically generates the elegant, fine-line Christmas vector assets into `public/festivals/christmas/` (`garland.svg`, `snowflake-lace.svg`, `reindeer-emblem.svg`, `bell-duo.svg`).
- **`config.js`** — Turn decorations ON/OFF (`enabled: true/false`), switch festival (`'christmas' | 'newyear' | 'diwali' | 'holi'`), and toggle greeting bar / snowfall / ornaments.
- **`FestivalDecor.jsx`** — React component rendering the deep emerald & champagne-gold ribbon, garland, corner emblems, and drifting crystal snowflakes.
- **`festival.css`** — Pure GPU-composited CSS animations (`transform` + `opacity`) so the website stays fast.

## Regenerate Assets with Python
```bash
python3 src/festivals/generate_decor.py
```

## Quick Toggle
Open `src/festivals/config.js` and set `enabled: false` to turn everything off.
