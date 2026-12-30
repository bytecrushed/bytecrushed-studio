import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function PublicAnnouncementBar({
  text,
  href
}: {
  text: string;
  href?: string;
}) {
  if (!text.trim()) return null;

  const inner = (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
      <span>{text}</span>
      {href ? <ArrowRight className="h-3.5 w-3.5 shrink-0" /> : null}
    </span>
  );

  return (
    <div className="w-full bg-[var(--accent)] px-4 py-2 text-center">
      {href ? (
        href.startsWith('http') ? (
          <a href={href} target="_blank" rel="noreferrer" className="hover:underline">
            {inner}
          </a>
        ) : (
          <Link href={href} className="hover:underline">
            {inner}
          </Link>
        )
      ) : (
        inner
      )}
    </div>
  );
}
