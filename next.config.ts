import type { NextConfig } from "next";

import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
    poweredByHeader: false, // No revelar tecnología en cabeceras HTTP
    async headers() {
        const cspHeader = `
            default-src 'self';
            script-src 'self' 'unsafe-eval' 'unsafe-inline' https://*.sentry.io https://*.supabase.co;
            style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
            font-src 'self' https://fonts.gstatic.com;
            img-src 'self' blob: data: https://*.supabase.co https://*.sentry.io https://*.supabase.in;
            connect-src 'self' https://*.supabase.co https://*.sentry.io wss://*.supabase.co;
            media-src 'self' https://*.supabase.co;
            frame-src 'self';
            object-src 'none';
            base-uri 'self';
            form-action 'self';
            frame-ancestors 'none';
        `.replace(/\s{2,}/g, ' ').trim();

        return [
            {
                source: '/(.*)',
                headers: [
                    { key: 'Content-Security-Policy', value: cspHeader },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'X-Frame-Options', value: 'DENY' },
                    { key: 'X-XSS-Protection', value: '1; mode=block' },
                    { key: 'Referrer-Policy', value: 'strict-origin' },
                    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=(), midi=(), sync-xhr=(), usb=(), fullscreen=(self)' }
                ],
            },
        ]
    },
    typescript: {
        // FORCE: Ahora que hemos limpiado los tipos, queremos errores en build para solidez
        ignoreBuildErrors: false,
    },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '*',
            },
        ],
    },
    // CRITICAL: Next.js settings
    typedRoutes: false,
    experimental: {
        serverActions: {
            bodySizeLimit: '10mb',
        },
    },
};

// Configuración de Sentry
const sentryConfig = {
    silent: true,
    org: "medsoccerpro", // Corregido según tu captura de pantalla
    project: "javascript-nextjs",
    widenClientFileUpload: true,
    transpileClientSDK: false,
    // tunnelRoute: "/monitoring", // Desactivado para prueba directa
    hideSourceMaps: true,
    disableLogger: true,
    automaticVercelCronInstrumentation: true,
};

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "medsoccerpro",

  project: "javascript-nextjs",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
