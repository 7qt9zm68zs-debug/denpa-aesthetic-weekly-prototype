import { defineConfig } from "astro/config";
import { resolve } from "node:path";

export default defineConfig({
  output: "static",
  cacheDir: resolve(process.env.DENPA_ASTRO_CACHE_DIR ?? "D:/DenpaVisualIndex/cache/astro"),
  build: { format: "file" },
  vite: { server: { fs: { allow: ["D:/DenpaVisualIndex"] } } }
});
