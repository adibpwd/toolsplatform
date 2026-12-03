import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const workerUrl = process.env.WORKER_URL ?? "http://localhost:8787";
const hmrHost = process.env.VITE_HMR_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  server: {
    // izinkan akses lewat domain cloudflared tunnel
    allowedHosts: true,
    // HMR lewat tunnel (https -> wss:443)
    hmr: hmrHost ? { host: hmrHost, protocol: "wss", clientPort: 443 } : undefined,
    // same-origin: /api diteruskan ke worker
    proxy: {
      "/api": { target: workerUrl, changeOrigin: true },
    },
    watch: { usePolling: !!process.env.WORKER_URL },
  },
});
