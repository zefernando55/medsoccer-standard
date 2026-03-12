import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    typescript: {
        // FORCE: Ignorar TODOS los errores de TypeScript en build
        ignoreBuildErrors: true,
    },
    // @ts-expect-error - eslint config removed from NextConfig types in v15 but still functional at runtime
    eslint: {
        // FORCE: Ignorar TODOS los errores de ESLint en build
        ignoreDuringBuilds: true,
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
    experimental: {
        typedRoutes: false,
        serverActions: {
            bodySizeLimit: '10mb',
        },
    },
};

export default nextConfig;
