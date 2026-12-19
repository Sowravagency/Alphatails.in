export default function AlphaTailsLogo({ size = 34, color = 'currentColor', className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <g
        stroke={color}
        strokeWidth="4.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Top crown of head between ears */}
        <path d="M29 19 C38 12, 62 12, 71 19" />

        {/* Lower rounded face / cheeks & chin */}
        <path d="M13 59 C13 78, 28 87, 50 87 C72 87, 87 78, 87 59" />

        {/* Left wavy-top floppy ear with subtle modern line-break accent */}
        <path d="M29 19 C26 12, 19 12, 15 16 C12 19, 8 15, 5 22 C3 27, 2 33, 2 38" />
        <circle cx="2.5" cy="45.5" r="0.8" fill={color} />
        <path d="M3 52 C5 60, 12 61, 17 57 C26 49, 31 32, 29 19" />

        {/* Right wavy-top floppy ear */}
        <path d="M71 19 C74 12, 81 12, 85 16 C88 19, 92 15, 95 22 C98 30, 99 45, 97 52 C95 60, 88 61, 83 57 C74 49, 69 32, 71 19 Z" />

        {/* Happy squinting eyes (>  <) */}
        <path d="M28 50 L36 53.5 L28 57" />
        <path d="M72 50 L64 53.5 L72 57" />

        {/* Round outline nose */}
        <circle cx="50" cy="56.5" r="4.6" />

        {/* Cute puppy mouth (ω) connected to nose */}
        <path d="M50 61.1 V64.2" />
        <path d="M38 64.5 C38 71.5, 48.5 72.5, 50 65 C51.5 72.5, 62 71.5, 62 64.5" />
      </g>
    </svg>
  );
}
