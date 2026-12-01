import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["postgres"],
  // The reply drafter reads this file at run time, so it has to be part of the deployment.
  outputFileTracingIncludes: { "/*": [".claude/skills/**/*.md"] },
  devIndicators: false,
  distDir: process.env.NEXT_DIST_DIR || ".next",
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
