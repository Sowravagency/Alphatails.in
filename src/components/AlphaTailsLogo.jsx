export default function AlphaTailsLogo({ size = 22, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Floppy dog ears */}
      <path
        d="M17 20C9 21 6 31 9 40C10.5 44 15 44 17 39L20 26L17 20Z"
        fill="#00796B"
      />
      <path
        d="M47 20C55 21 58 31 55 40C53.5 44 49 44 47 39L44 26L47 20Z"
        fill="#00796B"
      />
      {/* Head */}
      <ellipse cx="32" cy="33" rx="18" ry="19" fill="#E0F7FA" stroke="#00796B" strokeWidth="3.2" />
      {/* Snout / muzzle */}
      <ellipse cx="32" cy="40" rx="9" ry="7" fill="#FFFFFF" />
      {/* Eyes */}
      <circle cx="25.5" cy="29" r="2.8" fill="#023047" />
      <circle cx="38.5" cy="29" r="2.8" fill="#023047" />
      <circle cx="26.4" cy="28" r="0.9" fill="#FFFFFF" />
      <circle cx="39.4" cy="28" r="0.9" fill="#FFFFFF" />
      {/* Cute nose */}
      <path
        d="M28 37C28 35.4 30 34.8 32 34.8C34 34.8 36 35.4 36 37C36 39 33.8 40.5 32 40.5C30.2 40.5 28 39 28 37Z"
        fill="#023047"
      />
      {/* Happy smile */}
      <path
        d="M32 40.5V42.5M32 42.5C30.5 44.5 27.8 44.5 26.5 43M32 42.5C33.5 44.5 36.2 44.5 37.5 43"
        stroke="#023047"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
