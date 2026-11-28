// Gera os ícones do PWA, favicon, badge e imagem de compartilhamento a partir do emblema da marca.
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const out = path.resolve(import.meta.dirname, "../public/icons");
mkdirSync(out, { recursive: true });

const defs = `
<defs>
  <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd770"/><stop offset="1" stop-color="#c98a06"/></linearGradient>
  <radialGradient id="globe" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#ff5a62"/><stop offset="1" stop-color="#9c0f17"/></radialGradient>
  <radialGradient id="bg" cx="0.5" cy="0.3" r="0.9"><stop offset="0" stop-color="#3a0a0e"/><stop offset="0.6" stop-color="#0e0e11"/><stop offset="1" stop-color="#08080a"/></radialGradient>
</defs>`;

const mark = `
<path d="M46 14.5A23 23 0 1 0 46 49.5" fill="none" stroke="url(#ring)" stroke-width="6" stroke-linecap="round"/>
<circle cx="30" cy="32" r="12.5" fill="url(#globe)"/>
<g fill="none" stroke="#ffd9db" stroke-opacity=".75" stroke-width="1.2">
  <ellipse cx="30" cy="32" rx="5.5" ry="12.5"/><path d="M17.5 32h25M19.5 25.5h21M19.5 38.5h21"/>
</g>
<g stroke="url(#ring)" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M43 26h8l3-3"/><path d="M43.5 32h12.5"/><path d="M43 38h8l3 3"/></g>
<g fill="#ffd770"><circle cx="55" cy="22" r="2.2"/><circle cx="58" cy="32" r="2.2"/><circle cx="55" cy="42" r="2.2"/></g>`;

/** Ícone quadrado: fundo da marca + emblema ocupando `scale` da área. */
const icon = (size, scale, rounded = 0) => {
  const s = (64 * scale) / 64;
  const offset = (64 - 64 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">${defs}
    <rect width="64" height="64" rx="${rounded}" fill="url(#bg)"/>
    <g transform="translate(${offset + 1.5} ${offset}) scale(${s})">${mark}</g></svg>`;
};

const png = (svg, file) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(path.join(out, file));

await png(icon(192, 0.78, 0), "icon-192.png");
await png(icon(512, 0.78, 0), "icon-512.png");
await png(icon(512, 0.6, 0), "maskable-512.png"); // zona segura de 80%
await png(icon(180, 0.74, 0), "apple-touch-icon.png");

// badge monocromático (Android usa só o canal alfa)
const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 64 64">
  <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M46 14.5A23 23 0 1 0 46 49.5"/></g>
  <circle cx="30" cy="32" r="11" fill="#fff"/></svg>`;
await png(badge, "badge-96.png");

writeFileSync(path.join(out, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${defs}<rect width="64" height="64" rx="14" fill="#0e0e11"/>${mark}</svg>`);

// Open Graph 1200x630
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">${defs}
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1050" cy="80" r="380" fill="#9c0f17" opacity=".35"/>
  <g transform="translate(90 175) scale(4.4)">${mark}</g>
  <text x="430" y="300" font-family="Arial Narrow, Arial, sans-serif" font-weight="800" font-size="130" fill="#fff">PRIME <tspan fill="#e01b26">TECH</tspan></text>
  <text x="436" y="370" font-family="Arial, sans-serif" font-weight="700" font-size="34" letter-spacing="8" fill="#f8c23a">ACESSÓRIOS • TECNOLOGIA</text>
  <text x="436" y="440" font-family="Arial, sans-serif" font-size="30" fill="#c9c9cf">Cajazeiras · Salvador — Peça pelo WhatsApp</text>
</svg>`;
await png(og, "og.png");

// Screenshots provisórios para o diálogo de instalação (substituídos por capturas reais em scripts/screenshots)
const shot = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${defs}
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g transform="translate(${w / 2 - 128} ${h / 2 - 200}) scale(4)">${mark}</g>
  <text x="${w / 2}" y="${h / 2 + 130}" text-anchor="middle" font-family="Arial Narrow, Arial" font-weight="800" font-size="64" fill="#fff">PRIME <tspan fill="#e01b26">TECH</tspan></text></svg>`;
await png(shot(720, 1280), "screenshot-mobile.png");
await png(shot(1280, 720), "screenshot-wide.png");

console.log("Ícones gerados em public/icons");
