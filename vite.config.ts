import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (
            id.includes("react-dom") ||
            id.includes("node_modules/react/") ||
            id.includes("react-router")
          ) {
            return "react-vendor";
          }
          if (id.includes("firebase") || id.includes("@firebase")) {
            if (id.includes("firestore")) return "firebase-firestore";
            if (id.includes("auth")) return "firebase-auth";
            return "firebase-vendor";
          }
          return undefined;
        },
      },
    },
  },
});
