/** @type {import('next').NextConfig} */
const nextConfig = {
  // Enable gzip compression for all responses
  compress: true,

  // Remove X-Powered-By header (minor security + bandwidth improvement)
  poweredByHeader: false,

  // Enable React strict mode for better dev-time warnings
  reactStrictMode: true,

  // Optimize images for modern formats
  images: {
    formats: ['image/avif', 'image/webp'],
  },

  // Tree-shake MUI packages — instead of loading the ENTIRE icon library,
  // Next.js will only bundle the icons actually imported. This is the single
  // biggest bundle size win in this project.
  experimental: {
    optimizePackageImports: [
      '@mui/icons-material',
      '@mui/material',
      '@emotion/react',
      '@emotion/styled',
    ],
  },

  async rewrites() {
    return [
      {
        source: '/cdn/:path*',
        destination: '/api/cdn/:path*',
      },
    ];
  },
};

module.exports = nextConfig;