import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The browser bundle contains only Firebase's public web-app configuration.
  // Administrative credentials and broker secrets must remain server-side.
};

export default nextConfig;
