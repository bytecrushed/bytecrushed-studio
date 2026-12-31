import type { ReactNode } from 'react';
import { ServiceWorkerRegister } from './sw-register';

export const metadata = { title: 'Melcombe Portal' };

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
