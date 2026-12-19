export default function AlphaTailsLogo({ size = 34, color = 'currentColor', className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Crisp vector rendering of: ᐡ ᐧ ﻌ ᐧ ᐡ */}
      {/* Left floppy ear: ᐡ */}
      <path
        d="M5 12C5 26 8 34 12.5 34C15.5 34 16.5 29 15.5 21"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right floppy ear: ᐡ */}
      <path
        d="M59 12C59 26 56 34 51.5 34C48.5 34 47.5 29 48.5 21"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left dot eye: ᐧ */}
      <circle cx="22.5" cy="21" r="2.7" fill={color} />
      {/* Right dot eye: ᐧ */}
      <circle cx="41.5" cy="21" r="2.7" fill={color} />
      {/* Cute puppy mouth/snout: ﻌ */}
      <path
        d="M25 25C25 28.5 27.5 30.2 29.8 30.2C31.2 30.2 32 29 32 27.6C32 29 32.8 30.2 34.2 30.2C36.5 30.2 39 28.5 39 25"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tiny nose dot */}
      <circle cx="32" cy="23.5" r="2.1" fill={color} />
    </svg>
  );
}
