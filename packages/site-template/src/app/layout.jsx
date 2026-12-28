import React from 'react';
import './globals.css';

export default function RootLayout({ children }) {
  const analyticsToken = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN?.trim() || '';
  return (
    <html lang="en-GB">
      <body>
        {children}
        {analyticsToken ? (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: analyticsToken })}
          />
        ) : null}
      </body>
    </html>
  );
}
