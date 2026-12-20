import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // העלאת תעודות ומסמכים של עובדים: עד 4MB לקובץ (Vercel מגביל בקשה ל-4.5MB).
  experimental: { serverActions: { bodySizeLimit: "4.4mb" } },
  // תמונת הפרופיל מ-GitHub בראש מסך הבית.
  images: { remotePatterns: [{ protocol: "https", hostname: "avatars.githubusercontent.com", pathname: "/**" }] },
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
