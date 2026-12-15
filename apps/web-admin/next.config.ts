import type { NextConfig } from "next";

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://api.fontshare.com; font-src 'self' data: https://fonts.gstatic.com https://cdn.fontshare.com; img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; connect-src 'self' ws: wss: http://localhost:* https:;" },
];

const isCapacitorExport = process.env.CAPACITOR_EXPORT === "true";

const nextConfig: NextConfig = {
  output: isCapacitorExport ? "export" : "standalone",
  ...(isCapacitorExport ? { images: { unoptimized: true }, trailingSlash: true } : {}),
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@heroicons/react/24/solid",
      "@heroicons/react/24/outline",
      "recharts",
      "date-fns",
      "framer-motion",
    ],
  },
  allowedDevOrigins: [
    "*.devtunnels.ms",
    "*.ngrok-free.app",
    "*.trycloudflare.com",
    "*.lhr.life",
    "*.loca.lt",
    "192.168.*",
    "10.*",
    "172.*",
  ],
  ...(isCapacitorExport
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: securityHeaders,
            },
            {
              source: "/fonts/:path*",
              headers: [
                { key: "Access-Control-Allow-Origin", value: "*" },
                { key: "Access-Control-Allow-Methods", value: "GET, OPTIONS" },
              ],
            },
          ];
        },
        async rewrites() {
          const target = process.env.API_PROXY_TARGET || "http://127.0.0.1:3001";
          return [
            {
              source: "/api/:path*",
              destination: `${target}/api/:path*`,
            },
          ];
        },
      }),
};

export default nextConfig;
