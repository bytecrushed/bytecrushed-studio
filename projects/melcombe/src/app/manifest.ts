import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Melcombe Portal',
    short_name: 'Melcombe',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0f172a',
    icons: [{ src: '/icons/logo.png', sizes: 'any', type: 'image/png', purpose: 'any' }]
  };
}
