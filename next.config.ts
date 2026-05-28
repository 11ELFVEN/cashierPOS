import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    APPSCRIPT_URL: process.env.APPSCRIPT_URL,
    APPSCRIPT_SECRET: process.env.APPSCRIPT_SECRET,
  }
};

export default nextConfig;
