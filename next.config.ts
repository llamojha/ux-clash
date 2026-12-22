import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Bundle jsdom's ESM dependencies for Node runtimes without require(esm).
  transpilePackages: ["jsdom"],
  turbopack: {
    rules: {
      "**/jsdom/lib/jsdom/living/css/helpers/computed-style.js": {
        loaders: ["./src/lib/rooms/jsdom-stylesheet.cjs"],
      },
    },
  },
  reactCompiler: true,
  headers: async () => [
    {
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    },
  ],
};

export default nextConfig;
