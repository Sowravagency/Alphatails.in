import './festival.css';
import { FESTIVAL_CONFIG, FESTIVAL_MESSAGES } from './config.js';

const SNOWFLAKE_COUNT = 10;

export function FestivalGreetingBar() {
  if (!FESTIVAL_CONFIG.enabled || !FESTIVAL_CONFIG.showGreetingBar) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;
  const msg = FESTIVAL_MESSAGES[theme];
  if (!msg) return null;

  return (
    <div className={`fest-ribbon fest-ribbon-${theme}`}>
      {theme === 'christmas' && (
        <img src="/festivals/christmas/bell-duo.svg" alt="" className="fest-ribbon-bell" aria-hidden="false" />
      )}
      <span className="fest-ribbon-text">{msg}</span>
      {theme === 'christmas' && (
        <img src="/festivals/christmas/bell-duo.svg" alt="" className="fest-ribbon-bell" aria-hidden="false" />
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
      {/* Delicate Top Pine & Champagne-Gold Garland */}
      {theme === 'christmas' && (
        <img
          src="/festivals/christmas/garland.svg"
          alt=""
          className="fest-garland"
        />
      )}

      {/* Subtle Corner Fine-Line Emblems (Reindeer Medallion & Twin Bells) */}
      {theme === 'christmas' && FESTIVAL_CONFIG.showOrnaments && (
        <>
          <img
            src="/festivals/christmas/reindeer-emblem.svg"
            alt=""
            className="fest-emblem fest-emblem-left"
          />
          <img
            src="/festivals/christmas/bell-duo.svg"
            alt=""
            className="fest-emblem fest-emblem-right"
          />
        </>
      )}

      {/* Delicate Crystalline Snowflakes (Python-generated 6-fold lace SVG) */}
      {FESTIVAL_CONFIG.showSnowfall && theme === 'christmas' &&
        Array.from({ length: SNOWFLAKE_COUNT }).map((_, i) => (
          <img
            key={i}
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
    </div>
  );
}
