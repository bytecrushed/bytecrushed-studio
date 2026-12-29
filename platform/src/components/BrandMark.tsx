import Link from 'next/link';

export function BrandIcon({ size = 24, inverted = false }: { size?: number; inverted?: boolean }) {
  const bg = inverted ? '#ffffff' : '#3404d1';
  const fg = inverted ? '#3404d1' : '#ffffff';
  const accent = inverted ? '#b7a6ff' : '#a894ff';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" fill={bg} />
      {/* Geometric compressed lowercase 'b' — crushed byte mark */}
      <rect x="8" y="6.5" width="4.5" height="19" rx="1.25" fill={fg} />
      <rect x="14.5" y="13.5" width="9.5" height="4.5" rx="1.25" fill={fg} />
      <rect x="14.5" y="21" width="9.5" height="4.5" rx="1.25" fill={fg} />
      <rect x="19.5" y="17.25" width="4.5" height="4.5" rx="1" fill={fg} />
      {/* Offset crushed bit accent */}
      <rect x="19.5" y="6.5" width="4.5" height="4.5" rx="1.25" fill={accent} />
    </svg>
  );
}

export function BrandLockup({
  href = '/',
  inverted = false,
  compact = false,
  className = ''
}: {
  href?: string | null;
  inverted?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const content = (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandIcon size={compact ? 22 : 26} inverted={inverted} />
      <span
        className={`font-display text-[15px] font-medium tracking-[-0.025em] leading-none ${
          inverted ? 'text-white' : 'text-[var(--ink)]'
        }`}
      >
        bytecrushed{' '}
        <span className={inverted ? 'text-white/70 font-normal' : 'text-[var(--ink-muted)] font-normal'}>
          studios
        </span>
      </span>
    </span>
  );

  if (!href) return content;

  return (
    <Link href={href} className="inline-flex items-center transition-opacity hover:opacity-85">
      {content}
    </Link>
  );
}
