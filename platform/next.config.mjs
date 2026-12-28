/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bytecrushed/design-system', '@bytecrushed/blocks', '@bytecrushed/recipes'],
  serverExternalPackages: [
    'better-sqlite3',
    'web-push',
    '@bytecrushed/cloudflare',
    '@bytecrushed/site-db',
    '@bytecrushed/generator',
    '@bytecrushed/hosting'
  ],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
