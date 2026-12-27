import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command, mode }) => {
  const root = import.meta.dirname;
  const api = loadEnv(mode, root).VITE_SUPABASE_URL;
  // A página só conversa com ela mesma e com o banco. No modo dev o Vite precisa de scripts embutidos.
  const csp = `default-src 'self'; connect-src 'self' ${api}; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  return {
    plugins: [
      react(),
      tailwindcss(),
      { name: "csp", transformIndexHtml: { order: "pre", handler: (html: string) => command === "build" ? html.replace("%CSP%", csp) : html.replace(/.*%CSP%.*\n/, "") } },
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: "script-defer",
        manifest: {
          id: "/", name: "fyt", short_name: "fyt", description: "Controle de saúde, dieta e exercícios", lang: "pt-BR",
          start_url: "/", scope: "/", display: "standalone", background_color: "#0B0A14", theme_color: "#0B0A14",
          icons: [
            { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          ],
        },
        // Só os arquivos do aplicativo ficam guardados no aparelho. Respostas do banco nunca entram no cache.
        workbox: { globPatterns: ["**/*.{js,css,html,woff2,webp,png}"], navigateFallback: "/index.html", importScripts: ["/avisos.js"] },
      }),
    ],
    resolve: { alias: { "@": path.resolve(root, "src"), "@shared": path.resolve(root, "shared") } },
    build: { rollupOptions: { output: { manualChunks: { charts: ["recharts"], supabase: ["@supabase/supabase-js"] } } } },
  };
});
