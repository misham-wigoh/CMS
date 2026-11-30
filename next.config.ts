import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dashboard is fully authenticated and request-dependent. Cache Components
  // would require every session read to sit behind a Suspense boundary; we opt
  // for request-time rendering here and keep caching for the delivery API and
  // storage layer instead. See docs/ARCHITECTURE.md §10.
  cacheComponents: false,
  poweredByHeader: false,
  images: {
    // User-uploaded assets are served from Firebase Storage or the local driver.
    unoptimized: true,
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
