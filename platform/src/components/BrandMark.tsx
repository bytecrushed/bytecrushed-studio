import Link from 'next/link';

// Official bytecrushed studios Vector Mark (v5) — bare mark with no background container
function BrandMarkPaths() {
  return (
    <g>
      {/* Left half (b-side): outer edge + 3 sections via 2 inner meridians + centre horizontal axis */}
      <line x1="6" y1="4" x2="6" y2="96" />
      <path d="M 6 4 A 44 46 0 0 1 6 96" />
      <path d="M 6 4 A 29.33 46 0 0 1 6 96" />
      <path d="M 6 4 A 14.67 46 0 0 1 6 96" />
      <line x1="6" y1="50" x2="50" y2="50" />
      {/* Right half (c-side): outer edge + 3 sections via 2 inner meridians + centre horizontal axis */}
      <line x1="94" y1="4" x2="94" y2="96" />
      <path d="M 94 4 A 44 46 0 0 0 94 96" />
      <path d="M 94 4 A 29.33 46 0 0 0 94 96" />
      <path d="M 94 4 A 14.67 46 0 0 0 94 96" />
      <line x1="50" y1="50" x2="94" y2="50" />
    </g>
  );
}

export function BrandIcon({
  size = 26,
  inverted = false,
  className = ''
}: {
  size?: number;
  variant?: 'avatar' | 'mark';
  inverted?: boolean;
  className?: string;
}) {
  // Proportional viewBox stroke widths tuned for crisp, airy meridians at small UI sizes
  const strokeWidth = size <= 20 ? 3.2 : size <= 36 ? 2.8 : 2.5;
  const colorClass = inverted ? 'text-white' : 'text-[var(--accent-text)]';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${colorClass} ${className}`}
    >
      <BrandMarkPaths />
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
  variant?: 'avatar' | 'mark';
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
        <span
          className={
            inverted ? 'text-white/70 font-normal' : 'text-[var(--ink-muted)] font-normal'
          }
        >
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

/** Rounded Electric Cobalt square holding the crisp white v5 mark. */
export function BrandBadge({
  size = 32,
  className = ''
}: {
  size?: number;
  className?: string;
}) {
  const iconSize = Math.round(size * 0.56);
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[28%] bg-[var(--accent)] text-white shadow-[0_2px_10px_rgba(52,4,209,0.28)] ${className}`}
    >
      <BrandIcon size={iconSize} inverted />
    </span>
  );
}

/** Oversized decorative v5 geometric mark for subtle background texture. */
export function BrandWatermark({
  size = 360,
  inverted = false,
  className = ''
}: {
  size?: number;
  inverted?: boolean;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none select-none ${
        inverted ? 'text-white/[0.12]' : 'text-[var(--accent-text)]/[0.08]'
      } ${className}`}
    >
      <BrandMarkPaths />
    </svg>
  );
}

