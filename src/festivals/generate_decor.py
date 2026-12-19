"""Generate elegant, lightweight minimalist Christmas SVG decorations for AlphaTails.

Run from repo root:
    python3 src/festivals/generate_decor.py

Outputs crisp vector assets into public/festivals/christmas/:
  - garland.svg         (delicate top pine-and-gold fairy-light garland)
  - snowflake-lace.svg  (mathematically symmetric 6-fold crystal snowflake)
  - reindeer-emblem.svg (refined minimal gold line-art reindeer silhouette)
  - bell-duo.svg        (minimalist champagne-gold twin bell ornament)
"""

import math
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parents[2] / "public" / "festivals" / "christmas"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_snowflake_svg() -> str:
    """Parametrically generate a crisp 6-fold symmetric crystalline snowflake."""
    cx, cy = 50.0, 50.0
    parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="none">',
        '  <g stroke="#FFFFFF" stroke-linecap="round" stroke-linejoin="round">',
    ]
    for i in range(6):
        angle = math.radians(i * 60)
        dx, dy = math.cos(angle), math.sin(angle)
        ex, ey = cx + dx * 42, cy + dy * 42
        parts.append(f'    <line x1="{cx}" y1="{cy}" x2="{ex:.2f}" y2="{ey:.2f}" stroke-width="1.6" stroke-opacity="0.9"/>')
        # Delicate symmetrical branches
        for dist, length, spread in [(16, 8, 46), (27, 11, 48), (35, 6, 44)]:
            bx, by = cx + dx * dist, cy + dy * dist
            for sign in (-1, 1):
                ba = angle + math.radians(spread * sign)
                lx, ly = bx + math.cos(ba) * length, by + math.sin(ba) * length
                parts.append(
                    f'    <line x1="{bx:.2f}" y1="{by:.2f}" x2="{lx:.2f}" y2="{ly:.2f}" stroke-width="1.2" stroke-opacity="0.78"/>'
                )
        # Tiny diamond tip
        tip_x, tip_y = cx + dx * 44.5, cy + dy * 44.5
        parts.append(f'    <circle cx="{tip_x:.2f}" cy="{tip_y:.2f}" r="1.4" fill="#E0F7FA" stroke="none"/>')

    # Delicate inner hexagon
    hex_pts = " ".join(
        f"{cx + math.cos(math.radians(k * 60)) * 9:.2f},{cy + math.sin(math.radians(k * 60)) * 9:.2f}"
        for k in range(6)
    )
    parts.append(f'    <polygon points="{hex_pts}" stroke-width="1.1" stroke-opacity="0.65"/>')
    parts.append('    <circle cx="50" cy="50" r="2.2" fill="#D4AF37" stroke="none"/>')
    parts.append("  </g>")
    parts.append("</svg>")
    return "\n".join(parts)


def make_garland_svg() -> str:
    """Delicate sweeping pine garland with warm champagne-gold lights & tiny hanging ornaments."""
    w, h = 1200, 46
    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="none" fill="none">',
        '  <defs>',
        '    <radialGradient id="glow" cx="50%" cy="50%" r="50%">',
        '      <stop offset="0%" stop-color="#FFE599" stop-opacity="0.95"/>',
        '      <stop offset="45%" stop-color="#D4AF37" stop-opacity="0.45"/>',
        '      <stop offset="100%" stop-color="#D4AF37" stop-opacity="0"/>',
        '    </radialGradient>',
        '  </defs>',
    ]
    # Soft scalloped champagne wire
    swags = 6
    swag_w = w / swags
    wire_d = [f"M 0 4"]
    for i in range(swags):
        x0 = i * swag_w
        xm = x0 + swag_w / 2
        x1 = x0 + swag_w
        wire_d.append(f"Q {xm:.1f} 26 {x1:.1f} 4")
    parts.append(f'  <path d="{" ".join(wire_d)}" stroke="#D4AF37" stroke-opacity="0.68" stroke-width="1.2"/>')

    # Delicate pine needle sprays along each swag
    for i in range(swags):
        x0 = i * swag_w
        for t_idx in range(1, 12):
            t = t_idx / 12.0
            px = x0 + swag_w * t
            # quadratic bezier y
            py = (1 - t) ** 2 * 4 + 2 * (1 - t) * t * 26 + t ** 2 * 4
            for side in (-1, 1):
                nx = px + side * 6
                ny = py + 5.5 + (t_idx % 2) * 2
                parts.append(
                    f'  <line x1="{px:.1f}" y1="{py:.1f}" x2="{nx:.1f}" y2="{ny:.1f}" '
                    f'stroke="#1E6B5C" stroke-opacity="0.42" stroke-width="1.1" stroke-linecap="round"/>'
                )
        # Warm glowing fairy bulb at center and quarter points
        for t in (0.25, 0.5, 0.75):
            px = x0 + swag_w * t
            py = (1 - t) ** 2 * 4 + 2 * (1 - t) * t * 26 + t ** 2 * 4
            r_glow = 9 if t == 0.5 else 6.5
            r_core = 2.6 if t == 0.5 else 1.8
            parts.append(f'  <circle cx="{px:.1f}" cy="{py + 2:.1f}" r="{r_glow}" fill="url(#glow)"/>')
            parts.append(f'  <circle cx="{px:.1f}" cy="{py + 2:.1f}" r="{r_core}" fill="#FFF6D6"/>')

        # Subtle hanging gold teardrop ornament at the apex of every other swag
        if i % 2 == 1:
            ox = x0 + swag_w / 2
            oy = 15
            parts.append(f'  <line x1="{ox:.1f}" y1="{oy}" x2="{ox:.1f}" y2="{oy + 11}" stroke="#D4AF37" stroke-width="0.9" stroke-opacity="0.8"/>')
            parts.append(f'  <circle cx="{ox:.1f}" cy="{oy + 16}" r="5" fill="#8B1E2D" stroke="#D4AF37" stroke-width="1"/>')
            parts.append(f'  <circle cx="{ox - 1.5:.1f}" cy="{oy + 14.5}" r="1.2" fill="#FFD6DC" fill-opacity="0.8"/>')
        else:
            # Tiny crimson holly berries pair
            bx = x0 + swag_w / 2
            by = 17
            parts.append(f'  <circle cx="{bx - 2.6:.1f}" cy="{by}" r="2.2" fill="#9E2A2B" fill-opacity="0.85"/>')
            parts.append(f'  <circle cx="{bx + 2.6:.1f}" cy="{by + 0.8}" r="2.0" fill="#B5383A" fill-opacity="0.85"/>')

    parts.append("</svg>")
    return "\n".join(parts)


def make_reindeer_emblem_svg() -> str:
    """Refined minimal champagne-gold & emerald reindeer line-art emblem."""
    return """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none">
  <defs>
    <linearGradient id="gold" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E7C96A"/>
      <stop offset="50%" stop-color="#C9A227"/>
      <stop offset="100%" stop-color="#9A7611"/>
    </linearGradient>
  </defs>
  <!-- Soft medallion ring -->
  <circle cx="60" cy="60" r="52" fill="#0B3B34" fill-opacity="0.06" stroke="url(#gold)" stroke-width="1.2" stroke-opacity="0.65"/>
  <circle cx="60" cy="60" r="46" stroke="url(#gold)" stroke-width="0.7" stroke-dasharray="2 3.5" stroke-opacity="0.55"/>
  <!-- Minimal branching antlers -->
  <g stroke="url(#gold)" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
    <path d="M51 44 C48 31, 41 24, 30 19"/>
    <path d="M44 31 L46 21"/>
    <path d="M39 25 L32 28"/>
    <path d="M69 44 C72 31, 79 24, 90 19"/>
    <path d="M76 31 L74 21"/>
    <path d="M81 25 L88 28"/>
  </g>
  <!-- Elegant geometric stag head -->
  <path d="M46 47 C40 43, 35 45, 34 49 C39 51, 43 52, 46 53
           C46 66, 52 80, 60 86
           C68 80, 74 66, 74 53
           C77 52, 81 51, 86 49 C85 45, 80 43, 74 47
           C70 43, 50 43, 46 47 Z"
        fill="#0E4D42" fill-opacity="0.14" stroke="url(#gold)" stroke-width="2" stroke-linejoin="round"/>
  <path d="M60 54 L60 76" stroke="url(#gold)" stroke-width="1" stroke-opacity="0.45"/>
  <!-- Subtle North Star above antlers -->
  <path d="M60 12 L61.8 18.2 L68 20 L61.8 21.8 L60 28 L58.2 21.8 L52 20 L58.2 18.2 Z" fill="url(#gold)"/>
  <!-- Tiny nose highlight -->
  <circle cx="60" cy="80" r="2.2" fill="#9E2A2B" fill-opacity="0.8"/>
</svg>"""


def make_bell_duo_svg() -> str:
    """Minimalist champagne-gold twin bell ornament with delicate pine sprigs."""
    return """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110" fill="none">
  <defs>
    <linearGradient id="brass" x1="15" y1="20" x2="95" y2="95" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F2DC88"/>
      <stop offset="55%" stop-color="#C9A227"/>
      <stop offset="100%" stop-color="#8C6A0B"/>
    </linearGradient>
  </defs>
  <!-- Delicate pine sprigs -->
  <g stroke="#1E6B5C" stroke-width="1.4" stroke-linecap="round" stroke-opacity="0.72">
    <path d="M55 24 C42 20, 28 24, 18 32"/>
    <path d="M36 22 L30 16 M28 25 L21 21 M44 22 L40 15"/>
    <path d="M55 24 C68 20, 82 24, 92 32"/>
    <path d="M74 22 L80 16 M82 25 L89 21 M66 22 L70 15"/>
  </g>
  <!-- Left bell -->
  <g transform="rotate(-14 42 54)">
    <path d="M42 30 C32 30, 28 40, 28 52 L22 66 H62 L56 52 C56 40, 52 30, 42 30 Z"
          fill="url(#brass)" fill-opacity="0.22" stroke="url(#brass)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="42" cy="70" r="3.4" fill="url(#brass)"/>
  </g>
  <!-- Right bell -->
  <g transform="rotate(14 68 54)">
    <path d="M68 30 C58 30, 54 40, 54 52 L48 66 H88 L82 52 C82 40, 78 30, 68 30 Z"
          fill="url(#brass)" fill-opacity="0.22" stroke="url(#brass)" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="68" cy="70" r="3.4" fill="url(#brass)"/>
  </g>
  <!-- Minimalist silk bow & berries -->
  <path d="M55 26 C46 18, 38 22, 42 28 C46 32, 52 29, 55 26 Z" fill="#9E2A2B" fill-opacity="0.88"/>
  <path d="M55 26 C64 18, 72 22, 68 28 C64 32, 58 29, 55 26 Z" fill="#9E2A2B" fill-opacity="0.88"/>
  <circle cx="55" cy="26" r="2.8" fill="#D4AF37"/>
</svg>"""


def main():
    files = {
        "snowflake-lace.svg": make_snowflake_svg(),
        "garland.svg": make_garland_svg(),
        "reindeer-emblem.svg": make_reindeer_emblem_svg(),
        "bell-duo.svg": make_bell_duo_svg(),
    }
    for name, content in files.items():
        path = OUT_DIR / name
        path.write_text(content, encoding="utf-8")
        print(f"Generated {path.relative_to(OUT_DIR.parents[2])} ({len(content)} bytes)")


if __name__ == "__main__":
    main()
