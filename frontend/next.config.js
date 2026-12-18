/** @type {import('next').NextConfig} */
// Keep the production build separate from the dev server's webpack/HMR output.
// Sharing `.next` between `next build` and `next dev` can leave stale module
// manifests behind when switching between commands.
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
};
module.exports = nextConfig;
