// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    plugins: [
      VitePWA({
        outDir: ".output/public",
        strategies: "generateSW",
        registerType: "autoUpdate",
        injectRegister: false,
        manifest: false,
        devOptions: { enabled: false },
        includeAssets: ["breakbite-icon.svg", "breakbite-192.png", "breakbite-512.png"],
        workbox: {
          globPatterns: ["**/*.{js,css,html,ico,png,svg,webp,jpg,woff2}"],
          additionalManifestEntries: [{ url: "/manifest.webmanifest", revision: null }],
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                request.mode === "navigate" &&
                url.origin === self.location.origin &&
                url.pathname === "/" &&
                !url.pathname.startsWith("/~oauth") &&
                !url.pathname.startsWith("/api/"),
              handler: "NetworkFirst",
              options: {
                cacheName: "breakbite-pages",
                networkTimeoutSeconds: 3,
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 7 },
              },
            },
            {
              urlPattern: ({ request, url }) =>
                url.origin === self.location.origin &&
                ["script", "style", "font", "image"].includes(request.destination) &&
                /\/assets\/.+-[A-Za-z0-9_-]+\./.test(url.pathname),
              handler: "CacheFirst",
              options: {
                cacheName: "breakbite-assets",
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              },
            },
          ],
        },
      }),
    ],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  // Build a plain Node server so the whole site + backend runs as one process
  // (your PC, any Node host, or Google Cloud Run). No Cloudflare required.
  nitro: { preset: "node-server" },
});
