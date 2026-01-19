import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    transpilePackages: ['@supabase/supabase-js', '@supabase/ssr'],
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: '*',
            },
        ],
    },
    webpack: (config, { webpack, isServer }) => {
        // Universal polyfill for process.version
        config.plugins.push(
            new webpack.DefinePlugin({
                'process.version': JSON.stringify('v20.0.0'),
                'process.versions': JSON.stringify({ node: '20.0.0' }),
                'process.env.NEXT_RUNTIME': JSON.stringify(isServer ? 'nodejs' : 'browser'),
            })
        );
        return config;
    },
};

export default nextConfig;
