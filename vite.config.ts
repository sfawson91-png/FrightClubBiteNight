import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    strictPort: true,
  },
  build: {
    outDir: "dist",
    assetsDir: "bundle",
    sourcemap: false,
    rollupOptions: {
      input: {
        main: "index.html",
        studio: "studio/index.html",
      },
    },
  },
});
