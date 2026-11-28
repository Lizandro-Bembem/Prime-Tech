import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Prime Tech — Acessórios e Tecnologia",
    short_name: "Prime Tech",
    description: "Celulares, fones, caixas de som, carregadores, smartwatches e acessórios. Peça pelo WhatsApp.",
    start_url: "/?origem=app",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "portrait",
    background_color: "#08080a",
    theme_color: "#08080a",
    lang: "pt-BR",
    dir: "ltr",
    categories: ["shopping", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Catálogo", url: "/catalogo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Carrinho", url: "/carrinho", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Permutas", url: "/permutas", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    screenshots: [
      { src: "/icons/screenshot-mobile.png", sizes: "720x1280", type: "image/png", form_factor: "narrow", label: "Vitrine Prime Tech" },
      { src: "/icons/screenshot-wide.png", sizes: "1280x720", type: "image/png", form_factor: "wide", label: "Vitrine Prime Tech" },
    ],
  };
}
