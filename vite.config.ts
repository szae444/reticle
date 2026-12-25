import { defineConfig } from "vite";
import ssl from "@vitejs/plugin-basic-ssl";
import tailwind from "@tailwindcss/vite";
const proxy = {
  "^/ollama/api/(chat|tags)$": {
    target: "http://127.0.0.1:11434",
    rewrite: (p: string) => p.replace(/^\/ollama/, ""),
  },
};
export default defineConfig(({ mode }) => ({
  base: mode === "pages" ? "/reticle/" : "/",
  plugins: [...(mode === "pages" ? [] : [ssl()]), tailwind()],
  server: { host: true, port: 5173, strictPort: true, proxy },
  preview: { host: true, proxy },
  worker: { format: "es" },
}));
