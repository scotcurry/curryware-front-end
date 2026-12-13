import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Minimal server.js + traced node_modules in .next/standalone for the Docker image.
  output: "standalone",
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Headshots and logos rarely change, and a replaced image usually gets a new URL. This max-age is
    // also sent to browsers on /_next/image responses, so they stop re-requesting (default is 4 hours).
    minimumCacheTTL: 2678400, // 31 days
    // Team, league and transaction images come from Yahoo; best-available headshots from NFL.com.
    remotePatterns: [
      new URL("https://static.www.nfl.com/**"),
      new URL("https://s.yimg.com/**"),
      new URL("https://yahoofantasysports-res.cloudinary.com/**"),
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
