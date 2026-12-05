import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";
import path from "path";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { "/api": "http://127.0.0.1:3001" },
  },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  css: {
    postcss: {
      plugins: [tailwindcss, autoprefixer],
    },
  },
});
