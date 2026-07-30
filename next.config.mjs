/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the whole app ships as static files. There is no server —
  // which is the architectural backbone of the privacy guarantee.
  output: "export",

  // Static export can't optimize images at request time (no server), so the
  // built-in loader must be disabled.
  images: { unoptimized: true },

  // Fail the build on type errors / lint errors in CI. Flip to true only if
  // you want the build to tolerate them locally.
  typescript: { ignoreBuildErrors: false },
  eslint: { ignoreDuringBuilds: false },

  webpack: (config) => {
    // Enable WebAssembly. The wasm itself is loaded at runtime from /public
    // (see src/workers/parser.worker.ts), but this keeps the door open for
    // bundler-level wasm too.
    config.experiments = { ...config.experiments, asyncWebAssembly: true };
    return config;
  },
};

export default nextConfig;
