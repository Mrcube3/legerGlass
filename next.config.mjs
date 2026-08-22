import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    // The privacy SDK ships some node-targeted crypto; ensure browser builds resolve it.
    config.resolve.fallback = { ...config.resolve.fallback, fs: false, net: false, tls: false };

    // If the GitHub-Packages-only Privacy SDK isn't installed, alias it to a stub
    // so the app still builds and runs (demo mode). When it IS installed, the real
    // package is bundled and used for live mainnet reads.
    try {
      require.resolve("@starkware-libs/starknet-privacy-sdk");
    } catch {
      config.resolve.alias = {
        ...config.resolve.alias,
        "@starkware-libs/starknet-privacy-sdk": path.join(__dirname, "lib/sdk-stub.mjs"),
      };
    }
    return config;
  },
};

export default nextConfig;
