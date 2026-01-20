import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    typescript: {
        // FORCE: Ignorar TODOS los errores de TypeScript en build
        ignoreBuildErrors: true,
    },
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
    // CRITICAL: Disable type checking during production build
    experimental: {
        typedRoutes: false,
    },
};

export default nextConfig;
