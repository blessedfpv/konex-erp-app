import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // En local no hay funciones serverless. `vercel dev` las levanta en :3000
    // y este proxy hace que /api/anthropic funcione igual que en producción.
    proxy: {
      "/api": { target: "http://localhost:3000", changeOrigin: true },
    },
  },
});
