/** @type {import('next').NextConfig} */
const backend = process.env.CAFER_BACKEND_URL || "http://127.0.0.1:8000";

const nextConfig = {
  reactStrictMode: true,
  // Tarayıcı yalnızca /api/* adresine konuşur; Next.js bunu yerel backend'e aktarır (CORS ve gizli bilgi yok).
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
