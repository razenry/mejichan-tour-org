import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.microcms-assets.io",
      },
      {
        protocol: "https",
        hostname: "files.microcms-assets.io",
      },
      {
        protocol: "https",
        hostname: "umamusume.jp",
      },
      {
        protocol: "https",
        hostname: "stats.umapyoi.net",
      },
      {
        protocol: "https",
        hostname: "media.gametora.com",
      },
      {
        protocol: "https",
        hostname: "gametora.com",
      },
    ],
  },
};

export default nextConfig;
