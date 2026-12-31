import './festival.css';
import { FESTIVAL_CONFIG, FESTIVAL_MESSAGES } from './config.js';

const PARTICLE_COUNT = 12;

export function FestivalGreetingBar() {
  if (!FESTIVAL_CONFIG.enabled || !FESTIVAL_CONFIG.showGreetingBar) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;
  const msg = FESTIVAL_MESSAGES[theme];
  if (!msg) return null;

  return (
    <div className={`fest-ribbon fest-ribbon-${theme}`}>
      {theme === 'christmas' && (
        <img src="/festivals/christmas/bell-duo.svg" alt="" className="fest-ribbon-bell" aria-hidden="true" />
      )}
      {theme === 'newyear' && (
        <img src="/festivals/newyear/sparkle.svg" alt="" className="fest-ribbon-sparkle" aria-hidden="true" />
      )}
      <span className="fest-ribbon-text">{msg}</span>
      {theme === 'christmas' && (
        <img src="/festivals/christmas/bell-duo.svg" alt="" className="fest-ribbon-bell" aria-hidden="true" />
      )}
      {theme === 'newyear' && (
        <img src="/festivals/newyear/sparkle.svg" alt="" className="fest-ribbon-sparkle" aria-hidden="true" />
      )}
    </div>
  );
}

export default function FestivalDecor() {
  if (!FESTIVAL_CONFIG.enabled) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;

  return (
    <div className="fest-layer" aria-hidden="true">
      {/* ===== CHRISTMAS THEME ===== */}
      {theme === 'christmas' && (
        <img src="/festivals/christmas/garland.svg" alt="" className="fest-garland" />
      )}

      {theme === 'christmas' && FESTIVAL_CONFIG.showOrnaments && (
        <>
          <img src="/festivals/christmas/reindeer-emblem.svg" alt="" className="fest-emblem fest-emblem-left" />
          <img src="/festivals/christmas/bell-duo.svg" alt="" className="fest-emblem fest-emblem-right" />
        </>
      )}

      {FESTIVAL_CONFIG.showSnowfall && theme === 'christmas' &&
        Array.from({ length: 10 }).map((_, i) => (
          <img
            key={`cf-${i}`}
            src="/festivals/christmas/snowflake-lace.svg"
            alt=""
            className="fest-flake"
            style={{
              left: `${(i * 9.8 + 4) % 94}%`,
              width: `${14 + (i % 3) * 6}px`,
              height: `${14 + (i % 3) * 6}px`,
              animationDelay: `${(i * 1.4) % 11}s`,
              animationDuration: `${14 + (i % 4) * 3.5}s`,
            }}
          />
        ))}

      {/* ===== NEW YEAR THEME (Hangers, Bunting, Props & Golden Sparkles) ===== */}
      {theme === 'newyear' && (
        <>
          {/* Draped Champagne-Gold Bunting & Warm Fairy Lights */}
          <img src="/festivals/newyear/garland.svg" alt="" className="fest-ny-garland" />

          {/* Hanging Star & Bauble Hangers (Left & Right Corners) */}
          {FESTIVAL_CONFIG.showOrnaments && (
            <>
              <img src="/festivals/newyear/hanger-star.svg" alt="" className="fest-hanger fest-hanger-l1" />
              <img src="/festivals/newyear/hanger-bauble.svg" alt="" className="fest-hanger fest-hanger-l2" />
              <img src="/festivals/newyear/hanger-bauble.svg" alt="" className="fest-hanger fest-hanger-r2" />
              <img src="/festivals/newyear/hanger-star.svg" alt="" className="fest-hanger fest-hanger-r1" />

              {/* Subtle Bottom Corner Celebration Props */}
              <img src="/festivals/newyear/prop-firework.svg" alt="" className="fest-emblem fest-ny-prop-left" />
              <img src="/festivals/newyear/prop-firework.svg" alt="" className="fest-emblem fest-ny-prop-right" />
            </>
          )}

          {/* Lightweight Drifting Golden Sparkles */}
          {FESTIVAL_CONFIG.showSnowfall &&
            Array.from({ length: PARTICLE_COUNT }).map((_, i) => (
              <img
                key={`ny-${i}`}
                src="/festivals/newyear/sparkle.svg"
                alt=""
                className="fest-sparkle"
                style={{
                  left: `${(i * 8.4 + 3) % 94}%`,
                  width: `${11 + (i % 3) * 5}px`,
                  height: `${11 + (i % 3) * 5}px`,
                  animationDelay: `${(i * 1.1) % 10}s`,
                  animationDuration: `${11 + (i % 4) * 3}s`,
                }}
              />
            ))}
        </>
      )}
    </div>
  );
}
