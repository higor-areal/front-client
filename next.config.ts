import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (env vars, KV, etc.).
void initOpenNextCloudflareForDev();
