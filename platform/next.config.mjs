/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bytecrushed/design-system', '@bytecrushed/blocks', '@bytecrushed/recipes'],
  serverExternalPackages: [
    'better-sqlite3',
    '@bytecrushed/site-db',
    '@bytecrushed/generator',
    '@bytecrushed/hosting'
  ],
  images: {
    unoptimized: true
  }
};

export default nextConfig;
