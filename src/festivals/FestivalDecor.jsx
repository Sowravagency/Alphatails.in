import './festival.css';
import { FESTIVAL_CONFIG, FESTIVAL_MESSAGES } from './config.js';

const PARTICLE_COUNT = 14;
const SYMBOLS = {
  christmas: ['❄', '❅', '✦'],
  newyear: ['✦', '•', '✧'],
  diwali: ['✦', '●', '✧'],
  holi: ['●', '•', '✦'],
};
const HOLI_COLORS = ['#e91e63', '#00bcd4', '#ff9800', '#8bc34a', '#9c27b0'];

function BellIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M24 6c-7.5 0-12 5.5-12 13v8l-4 6h32l-4-6v-8c0-7.5-4.5-13-12-13z" fill="#F4C430" stroke="#9C6B00" strokeWidth="2" />
      <circle cx="24" cy="36" r="4" fill="#D49B00" stroke="#9C6B00" strokeWidth="1.5" />
      <path d="M18 8c2-2.5 10-2.5 12 0" stroke="#C62828" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="8" r="3" fill="#E53935" />
    </svg>
  );
}

function SantaHatIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M10 42C12 22 26 10 44 14C48 15 53 20 56 26L46 28C43 22 39 21 35 24C28 29 28 36 28 42H10Z" fill="#D32F2F" stroke="#8E0000" strokeWidth="2" />
      <rect x="6" y="40" width="44" height="10" rx="5" fill="#FFFFFF" stroke="#CFD8DC" strokeWidth="1.5" />
      <circle cx="55" cy="28" r="6" fill="#FFFFFF" stroke="#CFD8DC" strokeWidth="1.5" />
    </svg>
  );
}

function ReindeerIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      {/* Antlers */}
      <path d="M27 26L20 12M22 17L14 14M23 19L27 12" stroke="#6D4C41" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M53 26L60 12M58 17L66 14M57 19L53 12" stroke="#6D4C41" strokeWidth="3.5" strokeLinecap="round" />
      {/* Ears */}
      <ellipse cx="22" cy="34" rx="7" ry="4" transform="rotate(-24 22 34)" fill="#8D6E63" />
      <ellipse cx="58" cy="34" rx="7" ry="4" transform="rotate(24 58 34)" fill="#8D6E63" />
      {/* Head */}
      <ellipse cx="40" cy="46" rx="19" ry="20" fill="#A1887F" stroke="#6D4C41" strokeWidth="2" />
      {/* Muzzle */}
      <ellipse cx="40" cy="54" rx="11" ry="8" fill="#D7CCC8" />
      {/* Eyes */}
      <circle cx="33" cy="43" r="2.6" fill="#023047" />
      <circle cx="47" cy="43" r="2.6" fill="#023047" />
      {/* Red Nose */}
      <circle cx="40" cy="52" r="4.5" fill="#E53935" />
      <circle cx="38.5" cy="50.5" r="1.4" fill="#FFCDD2" />
      {/* Small Santa Hat */}
      <path d="M28 29C31 18 42 15 51 20L48 25C43 22 37 24 35 29H28Z" fill="#D32F2F" />
      <rect x="26" y="27" width="24" height="5" rx="2.5" fill="#FFFFFF" />
      <circle cx="51" cy="22" r="3" fill="#FFFFFF" />
    </svg>
  );
}

export function FestivalGreetingBar() {
  if (!FESTIVAL_CONFIG.enabled || !FESTIVAL_CONFIG.showGreetingBar) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;
  const msg = FESTIVAL_MESSAGES[theme];
  if (!msg) return null;

  return (
    <div className={`festival-greeting-bar festival-greeting-${theme}`}>
      {theme === 'christmas' && <BellIcon className="fest-bell-inline" />}
      <span>{msg}</span>
      {theme === 'christmas' && <BellIcon className="fest-bell-inline" />}
    </div>
  );
}

export default function FestivalDecor() {
  if (!FESTIVAL_CONFIG.enabled) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;

  const symbols = SYMBOLS[theme] || SYMBOLS.christmas;

  return (
    <div className="festival-layer" aria-hidden="true">
      {/* Twinkling String Lights */}
      {theme === 'christmas' && (
        <div className="festival-lights">
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className={`festival-bulb bulb-${i % 4}`} />
          ))}
        </div>
      )}

      {/* Christmas Ornaments: Hats, Reindeer & Jingle Bells */}
      {theme === 'christmas' && FESTIVAL_CONFIG.showOrnaments && (
        <>
          <SantaHatIcon className="fest-corner fest-hat-topright" />
          <ReindeerIcon className="fest-corner fest-reindeer-left" />
          <BellIcon className="fest-corner fest-bell-bottomright" />
        </>
      )}

      {/* Lightweight Falling Particles */}
      {FESTIVAL_CONFIG.showSnowfall &&
        Array.from({ length: PARTICLE_COUNT }).map((_, i) => {
          const left = `${(i * 7.1 + 3) % 97}%`;
          const delay = `${(i * 0.85) % 9}s`;
          const duration = `${10 + (i % 5) * 2.2}s`;
          const fontSize = `${11 + (i % 4) * 4}px`;
          const symbol = symbols[i % symbols.length];
          const colorStyle =
            theme === 'holi' ? { color: HOLI_COLORS[i % HOLI_COLORS.length] } : undefined;

          return (
            <span
              key={i}
              className={`festival-particle particle-${theme}`}
              style={{
                left,
                animationDelay: delay,
                animationDuration: duration,
                fontSize,
                ...colorStyle,
              }}
            >
              {symbol}
            </span>
          );
        })}
    </div>
  );
}
