export default function AlphaTailsLogo({ size = 34, color = 'currentColor', className = '' }) {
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
      {/* Outline-only dog face fitting edge-to-edge */}
      {/* Floppy left ear */}
      <path
        d="M14 14C6 18 3 32 7 44C9 49 14 48 16 42L19 24"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Floppy right ear */}
      <path
        d="M50 14C58 18 61 32 57 44C55 49 50 48 48 42L45 24"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Head outline */}
      <path
        d="M14 14C19 7 25 5 32 5C39 5 45 7 50 14C52 24 52 38 48 47C44 55 38 59 32 59C26 59 20 55 16 47C12 38 12 24 14 14Z"
        stroke={color}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Eyes (simple outline arcs/rings) */}
      <circle cx="24" cy="28" r="3" stroke={color} strokeWidth="3" />
      <circle cx="40" cy="28" r="3" stroke={color} strokeWidth="3" />
      {/* Muzzle / nose outline */}
      <path
        d="M26 39C26 36.5 28.5 35.5 32 35.5C35.5 35.5 38 36.5 38 39C38 42 35 44 32 44C29 44 26 42 26 39Z"
        stroke={color}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Smile outline */}
      <path
        d="M32 44V47.5M32 47.5C30 50.5 26 50.5 24 48.2M32 47.5C34 50.5 38 50.5 40 48.2"
        stroke={color}
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
