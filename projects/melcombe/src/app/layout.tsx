import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from './sw-register';
import './globals.css';

export const metadata = { title: 'Melcombe Portal' };
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#2f5d8a' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB">
      <body>
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  );
}
