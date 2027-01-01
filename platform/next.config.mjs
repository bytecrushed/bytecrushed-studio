import { loadWorkspaceEnv } from '../scripts/load-env.mjs';

loadWorkspaceEnv();

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@bytecrushed/design-system', '@bytecrushed/blocks', '@bytecrushed/recipes'],
  serverExternalPackages: [
    'better-sqlite3',
    'web-push',
    '@bytecrushed/cloudflare',
    '@bytecrushed/email-hosting',
    '@bytecrushed/site-db',
    '@bytecrushed/generator',
    '@bytecrushed/hosting'
  ],
  images: {
    unoptimized: true
  },
  eslint: {
    ignoreDuringBuilds: true
  },
  async redirects() {
    return [
      {
        source: '/portal',
        destination: '/workspace',
        permanent: true
      },
      {
        source: '/portal/:path*',
        destination: '/workspace/:path*',
        permanent: true
      }
    ];
  },
  experimental: {
    optimizePackageImports: [
      'lucide-react',
      'recharts',
      '@radix-ui/react-alert-dialog',
      '@tanstack/react-table',
      'cmdk'
    ],
    webpackBuildWorker: true,
    parallelServerCompiles: true,
    parallelServerBuildTraces: true
  }
};

export default nextConfig;
