import React from 'react';
import './globals.css';

export default function RootLayout({ children }) {
  const analyticsToken = process.env.NEXT_PUBLIC_CF_ANALYTICS_TOKEN?.trim() || '';
  const plausibleDomain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN?.trim() || '';
  const umamiWebsiteId = process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID?.trim() || '';
  const umamiScriptUrl = process.env.NEXT_PUBLIC_UMAMI_SCRIPT_URL?.trim() || 'https://cloud.umami.is/script.js';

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
        {plausibleDomain ? (
          <script defer data-domain={plausibleDomain} src="https://plausible.io/js/script.js" />
        ) : null}
        {umamiWebsiteId ? (
          <script defer src={umamiScriptUrl} data-website-id={umamiWebsiteId} />
        ) : null}
      </body>
    </html>
  );
}
