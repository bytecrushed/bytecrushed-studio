import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { Toaster } from 'sonner';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap'
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap'
});

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#3404d1' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0c12' }
  ]
};

export const metadata: Metadata = {
  title: {
    default: 'bytecrushed studios — Bespoke Websites & Managed Commerce for UK Businesses',
    template: '%s — bytecrushed studios'
  },
  description:
    'Handcrafted Next.js websites, online stores, and managed Cloudflare edge hosting built for ambitious UK businesses — with a calm client portal and clean full-code buyouts.',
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

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Google+Sans:ital,opsz,wght@0,17..18,400..700;1,17..18,400..700&display=swap"
        />
      </head>
      <body>
        {children}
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
