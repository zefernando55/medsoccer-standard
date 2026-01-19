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
        config.plugins.push(
            new webpack.DefinePlugin({
                'process.version': JSON.stringify('v20.0.0'),
                'process.versions': JSON.stringify({ node: '20.0.0' }),
            })
        );
        return config;
    },
};

export default nextConfig;
