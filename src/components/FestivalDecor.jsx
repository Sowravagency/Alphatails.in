import '../styles/festival.css';
import { FESTIVAL_CONFIG, FESTIVAL_MESSAGES } from '../config/festival.js';

const PARTICLE_COUNT = 18;
const SYMBOLS = {
  christmas: ['❄', '❅', '✦'],
  newyear: ['✦', '•', '✧'],
  diwali: ['✦', '●', '✧'],
  holi: ['●', '•', '✦'],
};
const HOLI_COLORS = ['#e91e63', '#00bcd4', '#ff9800', '#8bc34a', '#9c27b0'];

export function FestivalGreetingBar() {
  if (!FESTIVAL_CONFIG.enabled || !FESTIVAL_CONFIG.showGreetingBar) return null;
  const theme = FESTIVAL_CONFIG.theme;
  if (!theme || theme === 'none') return null;
  const msg = FESTIVAL_MESSAGES[theme];
  if (!msg) return null;

  return (
    <div className={`festival-greeting-bar festival-greeting-${theme}`}>
      {msg}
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
      {theme === 'christmas' && (
        <div className="festival-lights">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className={`festival-bulb bulb-${i % 4}`} />
          ))}
        </div>
      )}

      {Array.from({ length: PARTICLE_COUNT }).map((_, i) => {
        const left = `${(i * 5.7 + 2) % 98}%`;
        const delay = `${(i * 0.7) % 8}s`;
        const duration = `${9 + (i % 6) * 2.1}s`;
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
