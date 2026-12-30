import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';
import { MotionProvider, RouteTransition } from '@/components/motion/MotionPrimitives';
import { getSetting } from '@/lib/platform-settings';
import './globals.css';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#3404d1' },
    { media: '(prefers-color-scheme: dark)', color: '#050506' }
  ]
};

export async function generateMetadata(): Promise<Metadata> {
  const seoTitle =
    getSetting('site.seoTitle') ||
    'bytecrushed studios — UK Websites, Online Shops & Managed Hosting';
  const seoDescription =
    getSetting('site.seoDescription') ||
    'Custom UK websites and zero-commission online shops from £149 — with fast managed hosting, daily backups, and bytecrushed workspace from £49/month.';

  return {
    title: {
      default: seoTitle,
      template: '%s — bytecrushed studios'
    },
    description: seoDescription,
    manifest: '/manifest.webmanifest',
    icons: {
      icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }],
      apple: '/icon-192.svg'
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'default',
      title: 'bytecrushed studios'
    }
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const cfAnalyticsToken = getSetting('site.cfAnalyticsToken');
  const plausibleDomain = getSetting('site.plausibleDomain');
  const umamiScriptUrl = getSetting('site.umamiScriptUrl');
  const umamiWebsiteId = getSetting('site.umamiWebsiteId');

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
        {cfAnalyticsToken ? (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: cfAnalyticsToken })}
          />
        ) : null}
        {plausibleDomain ? (
          <script defer data-domain={plausibleDomain} src="https://plausible.io/js/script.js" />
        ) : null}
        {umamiScriptUrl && umamiWebsiteId ? (
          <script defer src={umamiScriptUrl} data-website-id={umamiWebsiteId} />
        ) : null}
      </head>
      <body>
        <MotionProvider>
          <RouteTransition>{children}</RouteTransition>
        </MotionProvider>
        <Toaster
          theme="system"
          position="bottom-right"
          toastOptions={{
            style: {
              background: 'var(--surface)',
              color: 'var(--ink)',
              border: '1px solid var(--border-strong)',
              boxShadow: 'var(--surface-shadow)'
            }
          }}
        />
      </body>
    </html>
  );
}
