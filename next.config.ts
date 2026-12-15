import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  output: process.env.TRIPVERSE_PAGES_EXPORT === "1" ? "export" : undefined,
  basePath: isProd ? "/trippers" : "",
  env: { NEXT_PUBLIC_BASE_PATH: isProd ? "/trippers" : "" },
  trailingSlash: true,

  images: {
    unoptimized: true,
  },

  allowedDevOrigins: ["127.0.0.1"],
};

export default nextConfig;
