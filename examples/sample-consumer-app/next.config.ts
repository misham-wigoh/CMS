import type { NextConfig } from "next";

/**
 * Next.js configuration for the sample consumer application.
 *
 * Configures Turbopack Tailwind CSS loaders and disables image optimization
 * to allow direct rendering of local or remote CMS media assets.
 */
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Allows serving CMS images without external domain whitelisting during development
    unoptimized: true,
  },
};

export default nextConfig;
