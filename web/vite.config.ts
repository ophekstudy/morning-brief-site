import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  publicDir: path.resolve(__dirname, "../data"),
  server: {
    fs: {
      allow: [path.resolve(__dirname, "..")],
    },
  },
});
