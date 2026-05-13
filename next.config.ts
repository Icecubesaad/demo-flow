import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow serving videos from the videos directory
  async rewrites() {
    return [
      {
        source: "/videos/:path*",
        destination: "/api/download/:path*",
      },
    ];
  },
  // Increase body size for API routes
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
  serverExternalPackages: [
    "playwright",
    "@aws-sdk/client-s3",
    "@aws-sdk/s3-request-presigner",
    "fluent-ffmpeg",
    "remotion",
    "@remotion/renderer",
    "@remotion/bundler",
    "@remotion/cli",
    "@remotion/compositor-linux-x64-gnu",
    "@remotion/compositor-linux-x64-musl",
    "@remotion/compositor-linux-arm64-gnu",
    "@remotion/compositor-linux-arm64-musl",
    "@remotion/compositor-darwin-x64",
    "@remotion/compositor-darwin-arm64",
    "@remotion/compositor-win-x64",
  ],
};

export default nextConfig;
