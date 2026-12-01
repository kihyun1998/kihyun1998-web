import type { NextConfig } from "next";
import cabin from './public/cabin/manifest.json';

const BLOG = 'https://blog.kihyun1998.com';

const CABIN_FILES = [
  cabin.geometry,
  ...Object.values(cabin.lightmaps).map((entry) => entry.file),
  ...Object.values(cabin.textures).map((entry) => entry.file),
];

const nextConfig: NextConfig = {
  async headers() {
    return CABIN_FILES.map((file) => ({
      source: `/cabin/${file}`,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }));
  },
  async redirects() {
    return [
      { source: '/ko', destination: `${BLOG}/ko`, permanent: true },
      { source: '/en', destination: `${BLOG}/en`, permanent: true },
      { source: '/ko/:path*', destination: `${BLOG}/ko/:path*`, permanent: true },
      { source: '/en/:path*', destination: `${BLOG}/en/:path*`, permanent: true },
    ];
  },
};

export default nextConfig;
