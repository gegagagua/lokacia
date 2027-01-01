import path from 'node:path';
import { loadEnvConfig } from '@next/env';
import type { NextConfig } from 'next';

// Monorepo: single .env at the repo root.
loadEnvConfig(path.resolve(process.cwd(), '../..'));
import createNextIntlPlugin from 'next-intl/plugin';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';
/** Sub-path hosting (e.g. /lokacia); unset at a domain root. Must be set for both `next build` and `next start`. */
const BASE_PATH = (process.env.NEXT_BASE_PATH ?? '').replace(/\/$/, '');

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self)' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '') + ' https://challenges.cloudflare.com https://static.cloudflareinsights.com https://www.googletagmanager.com',
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://tiles.openfreemap.org https://api.maptiler.com https://www.googletagmanager.com https://*.google-analytics.com",
      "font-src 'self' data:",
      "connect-src 'self' https://tiles.openfreemap.org https://api.maptiler.com https://cloudflareinsights.com https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com " + (process.env.NODE_ENV === 'development' ? 'ws://localhost:4000 ' : '') + API_URL.replace(/^http/, 'ws'),
      "worker-src 'self' blob:",
      "frame-src 'self' https://challenges.cloudflare.com https://meet.jit.si https://www.youtube.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
];

const config: NextConfig = {
  basePath: BASE_PATH || undefined,
  env: { NEXT_PUBLIC_BASE_PATH: BASE_PATH },
  // infra/digitalfix/deploy.sh builds a self-contained folder next to the normal one
  ...(process.env.NEXT_STANDALONE ? { output: 'standalone' as const, outputFileTracingRoot: path.resolve(process.cwd(), '../..') } : {}),
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  // every visitor and every crawler gets title and description in <head>, never streamed later
  htmlLimitedBots: /.*/,
  poweredByHeader: false,
  transpilePackages: ['@lokacia/ui', '@lokacia/contracts'],
  typedRoutes: false,
  // one request less before the first paint: the stylesheet (about 25 KB) travels inside the HTML
  experimental: { inlineCss: true },
  images: { dangerouslyAllowSVG: true, contentDispositionType: 'inline', localPatterns: [{ pathname: `${BASE_PATH}/api/v1/media/**` }] },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${API_URL}/v1/:path*` }];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // pictures of the city never change under the same name (a new picture gets a new name)
      { source: '/city/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // the launch video and its poster: a week, so a new cut under the same name still reaches everybody
      { source: '/video/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/:file(icon-192.png|icon-512.png|icon-maskable-512.png|favicon-32.png|logo.svg|logo-dark.svg|manifest.webmanifest)', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(config);
