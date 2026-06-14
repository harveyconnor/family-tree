/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export — no server, no API routes. Deployable to GitHub Pages,
  // Netlify, Vercel, or any static host.
  output: "export",

  // next/image optimization needs a server; disable it for static export.
  images: { unoptimized: true },

  // GitHub Pages serves a project repo from /<repo-name>/. If you deploy there,
  // uncomment and set this to your repo name (e.g. "/family-tree").
  // basePath: "/family-tree",

  // Emit folder-style URLs (index.html in each dir) for friendlier static hosting.
  trailingSlash: true,
};

export default nextConfig;
