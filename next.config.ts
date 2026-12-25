import type { NextConfig } from "next";

const securityHeaders = [
  // No other site may show this app in a frame and trick people into clicking in it.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Project and ad ids stay out of the links that other sites see.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
  // The first version's addresses, still used by old links and sign-in settings.
  redirects: async () => [
    { source: "/dashboard", destination: "/chats", permanent: false },
    { source: "/projects/:path*", destination: "/chats/:path*", permanent: false },
  ],
  poweredByHeader: false,
  // A phone lamp moves about thirty times a second. In the terminal it would bury everything else.
  logging: { incomingRequests: { ignore: [/\/lamp\/[^/]+\/light/] } },
  cacheComponents: true,
  partialPrefetching: true,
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
