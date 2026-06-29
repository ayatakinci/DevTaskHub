/**
 * Module Federation note: @module-federation/nextjs-mf does not support the
 * App Router (Next.js 13+). The federation config is preserved below but
 * disabled. To enable in production, migrate to @module-federation/enhanced
 * which has App Router support, or serve the partner-portal as an iframe.
 *
 * See docs/adr/003-microfrontends.md
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  experimental: {
    serverComponentsExternalPackages: [],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.amazonaws.com' },
    ],
  },

  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
