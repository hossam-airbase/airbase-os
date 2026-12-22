import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }
      ]
    }];
  },
  async rewrites() {
    const configuredOrigin = process.env.AIRBASE_API_ORIGIN;
    if (!configuredOrigin) return [];
    const origin = new URL(configuredOrigin);
    const localDevelopment = ["localhost", "127.0.0.1", "::1"].includes(origin.hostname);
    if (origin.protocol !== "https:" && !(localDevelopment && origin.protocol === "http:")) {
      throw new Error("AIRBASE_API_ORIGIN must use HTTPS outside local development.");
    }
    if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
      throw new Error("AIRBASE_API_ORIGIN must be a clean origin without credentials or path.");
    }
    return [{
      source: "/api/:path*",
      destination: `${origin.origin}/api/:path*`,
    }];
  }
  // CSP is deployment-specific and must be set once Firebase and API hostnames are fixed.
};

export default nextConfig;
