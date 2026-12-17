import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

// In development the Vite server proxies /api and /media to the FastAPI backend,
// so the frontend always talks to its own origin (same as behind nginx in production).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_DEV_API_TARGET || "http://localhost:8000";
  return {
    plugins: [react()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    server: {
      port: 5173,
      proxy: { "/api": target, "/media": target },
    },
    build: {
      sourcemap: true,
      // three.js and Lottie are only loaded when a manual shows a 3D model or animation
      // (both viewers are lazy imports), so their large chunks never block first paint.
      chunkSizeWarningLimit: 1200,
    },
  };
});
