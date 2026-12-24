import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { handleWallpaperRequest } from "./server/wallpaper.mjs";

function wallpaperApi(): Plugin {
  return {
    name: "rim-glass-wallpaper-api",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleWallpaperRequest(req, res).then((handled) => {
          if (!handled) next();
        });
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        void handleWallpaperRequest(req, res).then((handled) => {
          if (!handled) next();
        });
      });
    },
  };
}

export default defineConfig({
  root: "preview",
  plugins: [wallpaperApi()],
  resolve: {
    alias: {
      obsidian: fileURLToPath(new URL("./preview/obsidian-stub.ts", import.meta.url)),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 43173,
    strictPort: true,
  },
  preview: {
    host: "127.0.0.1",
    port: 43173,
    strictPort: true,
  },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
