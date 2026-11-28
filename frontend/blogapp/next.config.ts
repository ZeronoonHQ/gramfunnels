/** @type {import('next').NextConfig} */
const nextConfig = {
  basePath: '/blog',
  assetPrefix: '/blog',
  trailingSlash: false,
  turbopack: {
    root: __dirname, // force Next.js to treat THIS folder as the root
  },
};

export default nextConfig;