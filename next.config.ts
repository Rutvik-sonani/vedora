import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
  },
  allowedDevOrigins: ["*.trycloudflare.com"],
  agentRules: false,
};

export default nextConfig;
