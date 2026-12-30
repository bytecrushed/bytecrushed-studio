import Link from 'next/link';

// Official bytecrushed studios Variable-Stroke Vector Mark (v5)
function BrandMarkPaths() {
  return (
    <g vectorEffect="non-scaling-stroke">
      {/* Left half (b-side): outer edge + 3 sections via 2 inner meridians + centre horizontal axis */}
      <line x1="6" y1="4" x2="6" y2="96" vectorEffect="non-scaling-stroke" />
      <path d="M 6 4 A 44 46 0 0 1 6 96" vectorEffect="non-scaling-stroke" />
      <path d="M 6 4 A 29.33 46 0 0 1 6 96" vectorEffect="non-scaling-stroke" />
      <path d="M 6 4 A 14.67 46 0 0 1 6 96" vectorEffect="non-scaling-stroke" />
      <line x1="6" y1="50" x2="50" y2="50" vectorEffect="non-scaling-stroke" />
      {/* Right half (c-side): outer edge + 3 sections via 2 inner meridians + centre horizontal axis */}
      <line x1="94" y1="4" x2="94" y2="96" vectorEffect="non-scaling-stroke" />
      <path d="M 94 4 A 44 46 0 0 0 94 96" vectorEffect="non-scaling-stroke" />
      <path d="M 94 4 A 29.33 46 0 0 0 94 96" vectorEffect="non-scaling-stroke" />
      <path d="M 94 4 A 14.67 46 0 0 0 94 96" vectorEffect="non-scaling-stroke" />
      <line x1="50" y1="50" x2="94" y2="50" vectorEffect="non-scaling-stroke" />
    </g>
  );
}

export function BrandIcon({
  size = 26,
  variant = 'avatar',
  inverted = false,
  className = ''
}: {
  size?: number;
  variant?: 'avatar' | 'mark';
  inverted?: boolean;
  className?: string;
}) {
  const strokeWidth = size <= 24 ? 1.85 : size <= 44 ? 2.15 : 2.6;

  if (variant === 'mark') {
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
        className={`shrink-0 ${className}`}
      >
        <BrandMarkPaths />
      </svg>
    );
  }

  const bg = inverted ? '#ffffff' : '#3404d1';
  const fg = inverted ? '#3404d1' : '#f3f3f8';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="100" height="100" rx="22" ry="22" fill={bg} />
      <g
        transform="translate(17, 17) scale(0.66)"
        stroke={fg}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <BrandMarkPaths />
      </g>
    </svg>
  );
}

export function BrandLockup({
  href = '/',
  variant = 'avatar',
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
      <BrandIcon
        size={compact ? 24 : 28}
        variant={variant}
        inverted={inverted}
        className={variant === 'mark' ? (inverted ? 'text-white' : 'text-[var(--accent-text)]') : ''}
      />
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
