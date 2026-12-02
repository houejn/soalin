export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`brand-logo ${className}`.trim()}
      viewBox="0 0 164 40"
      role="img"
      aria-label="Soalin"
    >
      <rect x="0" y="4" width="32" height="32" rx="2" fill="#2457e6" />
      <text
        x="16"
        y="28"
        textAnchor="middle"
        fill="#ffffff"
        fontFamily="Segoe UI, Inter, sans-serif"
        fontSize="21"
        fontWeight="750"
      >
        S
      </text>
      <text
        x="42"
        y="29"
        fill="currentColor"
        fontFamily="Segoe UI, Inter, sans-serif"
        fontSize="26"
        fontWeight="750"
        letterSpacing="-1.2"
      >
        Soalin
      </text>
    </svg>
  );
}
