export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <img
      className={`brand-logo ${className}`.trim()}
      src="/soalin-mark.svg"
      alt="Soalin"
      width="760"
      height="240"
    />
  );
}
