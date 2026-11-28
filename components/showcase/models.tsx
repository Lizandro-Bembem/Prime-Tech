"use client";
/* Modelos 3D procedurais dos equipamentos (sem arquivos externos: carregam rápido
 * e funcionam offline). Cada modelo tem a base em y = 0 e a frente para +Z. */
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";

// ---------- Materiais compartilhados (criados uma única vez) ----------
let MATS: ReturnType<typeof createMaterials> | null = null;
function createMaterials() {
  return {
    matteBlack: new THREE.MeshStandardMaterial({ color: "#16161b", roughness: 0.55, metalness: 0.25 }),
    softBlack: new THREE.MeshStandardMaterial({ color: "#0f0f13", roughness: 0.9, metalness: 0 }),
    fabric: new THREE.MeshStandardMaterial({ color: "#1f1f25", roughness: 1, metalness: 0 }),
    rubber: new THREE.MeshStandardMaterial({ color: "#121216", roughness: 0.75, metalness: 0.05 }),
    glossyWhite: new THREE.MeshPhysicalMaterial({ color: "#f3f3f1", roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }),
    metalDark: new THREE.MeshStandardMaterial({ color: "#4a4a52", metalness: 1, roughness: 0.26 }),
    metalLight: new THREE.MeshStandardMaterial({ color: "#c9c9cf", metalness: 1, roughness: 0.22 }),
    gold: new THREE.MeshStandardMaterial({ color: "#e2ad45", metalness: 1, roughness: 0.28 }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#050508", roughness: 0.04, metalness: 0.6, clearcoat: 1 }),
    lensRing: new THREE.MeshStandardMaterial({ color: "#8a8a92", metalness: 1, roughness: 0.18 }),
    red: new THREE.MeshStandardMaterial({ color: "#e01b26", emissive: "#e01b26", emissiveIntensity: 1.6, toneMapped: false }),
    redMatte: new THREE.MeshStandardMaterial({ color: "#b3121b", roughness: 0.45, metalness: 0.3 }),
    goldGlow: new THREE.MeshStandardMaterial({ color: "#f8c23a", emissive: "#f8c23a", emissiveIntensity: 1.3, toneMapped: false }),
    portDark: new THREE.MeshStandardMaterial({ color: "#050507", roughness: 0.6 }),
    phoneBack: {
      red: new THREE.MeshPhysicalMaterial({ color: "#8e1219", roughness: 0.18, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
      graphite: new THREE.MeshPhysicalMaterial({ color: "#23252b", roughness: 0.2, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }),
      titanium: new THREE.MeshPhysicalMaterial({ color: "#d8d2c4", roughness: 0.25, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }),
    },
  };
}
export function mats() {
  if (!MATS) MATS = createMaterials();
  return MATS;
}

// ---------- Geometria: retângulo arredondado com UV normalizado ----------
const rrCache = new Map<string, THREE.ShapeGeometry>();
function roundedRect(w: number, h: number, r: number) {
  const key = `${w}:${h}:${r}`;
  const hit = rrCache.get(key);
  if (hit) return hit;
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ShapeGeometry(s, 10);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - x) / w;
    uv[i * 2 + 1] = (pos.getY(i) - y) / h;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  rrCache.set(key, g);
  return g;
}

// ---------- Texturas desenhadas em canvas (tela do celular e do relógio) ----------
const texCache = new Map<string, THREE.CanvasTexture>();
function displayFont() {
  if (typeof document === "undefined") return "Arial Narrow, Arial, sans-serif";
  const v = getComputedStyle(document.body).getPropertyValue("--font-oswald").trim();
  return v ? `${v}, Arial Narrow, sans-serif` : "Arial Narrow, Arial, sans-serif";
}
function drawEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, "#ffd770");
  g.addColorStop(1, "#c98a06");
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 0.22;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.27, Math.PI * 1.73);
  ctx.stroke();
  const rg = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, 1, cx, cy, r * 0.6);
  rg.addColorStop(0, "#ff5a62");
  rg.addColorStop(1, "#9c0f17");
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx - r * 0.1, cy, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = r * 0.08;
  for (const dy of [-0.35, 0, 0.35]) {
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.5, cy + dy * r);
    ctx.lineTo(cx + r * 1.2, cy + dy * r);
    ctx.stroke();
    ctx.fillStyle = "#ffd770";
    ctx.beginPath();
    ctx.arc(cx + r * 1.28, cy + dy * r, r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function phoneScreenTexture() {
  const key = "phone";
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1080;
  const ctx = c.getContext("2d")!;
  const bg = ctx.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, "#5a0a10");
  bg.addColorStop(0.45, "#16070a");
  bg.addColorStop(1, "#050507");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  // brilhos
  for (const [x, y, r, col] of [
    [380, 260, 300, "rgba(224,27,38,0.55)"],
    [80, 820, 260, "rgba(242,173,18,0.22)"],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  const font = displayFont();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = `600 34px ${font}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText("SEXTA, 27 DE NOVEMBRO", 256, 150);
  ctx.globalAlpha = 1;
  ctx.font = `700 190px ${font}`;
  ctx.fillText("12:30", 256, 330);
  drawEmblem(ctx, 230, 640, 70);
  ctx.font = `700 64px ${font}`;
  ctx.fillText("PRIME", 200, 800);
  ctx.fillStyle = "#e01b26";
  ctx.fillText("TECH", 360, 800);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = `500 24px ${font}`;
  ctx.fillText("ACESSÓRIOS • TECNOLOGIA", 256, 845);
  // dock
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.beginPath();
  ctx.roundRect(40, 940, 432, 100, 40);
  ctx.fill();
  const cols = ["#e01b26", "#f2ad12", "#25d366", "#f4f4f5"];
  cols.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(70 + i * 104, 958, 64, 64, 18);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  texCache.set(key, tex);
  return tex;
}

function watchScreenTexture() {
  const key = "watch";
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 480;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#040405";
  ctx.fillRect(0, 0, c.width, c.height);
  const cx = 200;
  const cy = 250;
  const rings: [number, string, number][] = [
    [150, "#e01b26", 0.78],
    [122, "#f2ad12", 0.6],
    [94, "#25d366", 0.42],
  ];
  ctx.lineCap = "round";
  for (const [r, col, p] of rings) {
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
    ctx.stroke();
  }
  const font = displayFont();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = `700 66px ${font}`;
  ctx.fillText("10:09", cx, cy + 22);
  ctx.font = `500 22px ${font}`;
  ctx.fillStyle = "#f8c23a";
  ctx.fillText("PRIME TECH", cx, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  texCache.set(key, tex);
  return tex;
}

// =====================================================================
// MODELOS
// =====================================================================

export function Phone({ color = "red" as "red" | "graphite" | "titanium" }) {
  const m = mats();
  const screen = useMemo(() => phoneScreenTexture(), []);
  const W = 0.74;
  const H = 1.52;
  const D = 0.085;
  return (
    <group position={[0, H / 2 + 0.02, 0]} rotation={[-0.07, 0, 0]}>
      {/* moldura */}
      <RoundedBox args={[W, H, D]} radius={0.1} smoothness={6} material={m.metalDark} castShadow />
      {/* tela */}
      <mesh geometry={roundedRect(W - 0.05, H - 0.05, 0.085)} position={[0, 0, D / 2 + 0.001]}>
        <meshBasicMaterial map={screen} toneMapped={false} />
      </mesh>
      {/* ilha da câmera frontal */}
      <mesh geometry={roundedRect(0.2, 0.05, 0.025)} position={[0, H / 2 - 0.09, D / 2 + 0.002]} material={m.softBlack} />
      {/* traseira de vidro */}
      <mesh geometry={roundedRect(W - 0.03, H - 0.03, 0.09)} position={[0, 0, -D / 2 - 0.001]} rotation={[0, Math.PI, 0]} material={m.phoneBack[color]} />
      {/* módulo de câmeras */}
      <group position={[0.15, H / 2 - 0.28, -D / 2 - 0.02]}>
        <RoundedBox args={[0.34, 0.34, 0.04]} radius={0.07} smoothness={4} material={m.phoneBack[color]} castShadow />
        {(
          [
            [-0.075, 0.075],
            [-0.075, -0.075],
            [0.08, 0],
          ] as const
        ).map(([x, y], i) => (
          <group key={i} position={[x, y, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <mesh material={m.lensRing}>
              <cylinderGeometry args={[0.062, 0.062, 0.03, 32]} />
            </mesh>
            <mesh position={[0, -0.016, 0]} material={m.glass}>
              <cylinderGeometry args={[0.045, 0.045, 0.004, 32]} />
            </mesh>
          </group>
        ))}
        <mesh position={[0.085, 0.11, -0.022]} material={m.goldGlow}>
          <sphereGeometry args={[0.018, 12, 12]} />
        </mesh>
      </group>
      {/* botões laterais */}
      <mesh position={[W / 2 + 0.006, 0.3, 0]} material={m.metalLight}>
        <boxGeometry args={[0.014, 0.16, 0.03]} />
      </mesh>
      <mesh position={[-W / 2 - 0.006, 0.38, 0]} material={m.metalLight}>
        <boxGeometry args={[0.014, 0.1, 0.03]} />
      </mesh>
      <mesh position={[-W / 2 - 0.006, 0.22, 0]} material={m.metalLight}>
        <boxGeometry args={[0.014, 0.1, 0.03]} />
      </mesh>
    </group>
  );
}

export function Headphones() {
  const m = mats();
  const band = useMemo(() => new THREE.TorusGeometry(0.56, 0.05, 16, 64, Math.PI), []);
  const pad = useMemo(() => new THREE.TorusGeometry(0.53, 0.035, 12, 48, Math.PI * 0.6), []);
  return (
    <group position={[0, 0.27, 0]}>
      <mesh geometry={band} material={m.matteBlack} castShadow />
      <mesh geometry={pad} rotation={[0, 0, Math.PI * 0.2]} material={m.softBlack} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.56, 0, 0]}>
          {/* garfo */}
          <mesh position={[0, 0.16, 0]} material={m.metalLight}>
            <boxGeometry args={[0.04, 0.16, 0.06]} />
          </mesh>
          {/* concha */}
          <group rotation={[0, 0, Math.PI / 2]}>
            <mesh material={m.matteBlack} castShadow>
              <cylinderGeometry args={[0.25, 0.27, 0.15, 48]} />
            </mesh>
            {/* almofada */}
            <mesh position={[0, -s * 0.09, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.softBlack}>
              <torusGeometry args={[0.18, 0.065, 16, 40]} />
            </mesh>
            {/* acabamento externo */}
            <mesh position={[0, s * 0.078, 0]} material={m.metalDark}>
              <cylinderGeometry args={[0.2, 0.2, 0.012, 48]} />
            </mesh>
            <mesh position={[0, s * 0.085, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.red}>
              <torusGeometry args={[0.205, 0.008, 8, 48]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

export function Speaker() {
  const m = mats();
  const L = 1.25;
  const R = 0.36;
  return (
    <group position={[0, R + 0.05, 0]}>
      <group rotation={[0, 0, Math.PI / 2]}>
        {/* corpo em tecido */}
        <mesh material={m.fabric} castShadow>
          <cylinderGeometry args={[R, R, L, 64]} />
        </mesh>
        {/* tampas de borracha + radiadores passivos + anel de LED */}
        {[-1, 1].map((s) => (
          <group key={s} position={[0, (s * L) / 2, 0]}>
            <mesh material={m.rubber}>
              <cylinderGeometry args={[R + 0.02, R + 0.02, 0.1, 64]} />
            </mesh>
            <mesh position={[0, s * 0.052, 0]} material={m.metalDark}>
              <cylinderGeometry args={[R * 0.72, R * 0.72, 0.01, 48]} />
            </mesh>
            <mesh position={[0, s * 0.058, 0]} material={m.rubber}>
              <cylinderGeometry args={[R * 0.32, R * 0.32, 0.012, 32]} />
            </mesh>
            <mesh position={[0, s * 0.056, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.red}>
              <torusGeometry args={[R * 0.82, 0.012, 8, 64]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* alça */}
      <group position={[0, R + 0.02, 0]}>
        <RoundedBox args={[0.95, 0.07, 0.16]} radius={0.03} position={[0, 0.17, 0]} material={m.rubber} castShadow />
        {[-0.42, 0.42].map((x) => (
          <mesh key={x} position={[x, 0.07, 0]} material={m.rubber}>
            <boxGeometry args={[0.08, 0.2, 0.14]} />
          </mesh>
        ))}
      </group>
      {/* faixa frontal com logo em LED */}
      <mesh position={[0, 0, R + 0.002]} material={m.red}>
        <boxGeometry args={[0.26, 0.035, 0.01]} />
      </mesh>
      {/* pés */}
      <mesh position={[0, -R - 0.02, 0]} material={m.rubber}>
        <boxGeometry args={[0.9, 0.05, 0.22]} />
      </mesh>
    </group>
  );
}

export function PillSpeaker() {
  const m = mats();
  return (
    <group position={[0, 0.36, 0]}>
      <mesh material={m.fabric} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 0.62, 48]} />
      </mesh>
      <mesh position={[0, 0.33, 0]} material={m.rubber}>
        <cylinderGeometry args={[0.205, 0.205, 0.05, 48]} />
      </mesh>
      {[-0.08, 0, 0.08].map((x) => (
        <mesh key={x} position={[x, 0.36, 0.05]} material={m.metalLight}>
          <cylinderGeometry args={[0.025, 0.025, 0.012, 16]} />
        </mesh>
      ))}
      <mesh position={[0, -0.33, 0]} material={m.rubber}>
        <cylinderGeometry args={[0.21, 0.21, 0.06, 48]} />
      </mesh>
      <mesh position={[0, -0.3, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.goldGlow}>
        <torusGeometry args={[0.205, 0.01, 8, 48]} />
      </mesh>
    </group>
  );
}

export function Smartwatch() {
  const m = mats();
  const screen = useMemo(() => watchScreenTexture(), []);
  return (
    <group position={[0, 0.5, 0]}>
      {/* pulseira em laço */}
      {/* anel no plano YZ; a escala externa em X alarga a "fita" da pulseira */}
      <group scale={[6, 1.15, 1]} position={[0, 0, 0.04]}>
        <mesh rotation={[0, Math.PI / 2, 0]} material={m.redMatte} castShadow>
          <torusGeometry args={[0.37, 0.035, 16, 64]} />
        </mesh>
      </group>
      {/* caixa */}
      <group position={[0, 0, 0.42]}>
        <RoundedBox args={[0.5, 0.6, 0.13]} radius={0.1} smoothness={6} material={m.metalDark} castShadow />
        <mesh geometry={roundedRect(0.44, 0.54, 0.085)} position={[0, 0, 0.066]}>
          <meshBasicMaterial map={screen} toneMapped={false} />
        </mesh>
        {/* coroa */}
        <mesh position={[0.27, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} material={m.metalLight}>
          <cylinderGeometry args={[0.045, 0.045, 0.06, 24]} />
        </mesh>
        <mesh position={[0.3, 0.1, 0]} rotation={[0, 0, Math.PI / 2]} material={m.red}>
          <cylinderGeometry args={[0.03, 0.03, 0.01, 24]} />
        </mesh>
      </group>
    </group>
  );
}

export function EarbudsCase() {
  const m = mats();
  return (
    <group>
      <group position={[0, 0.21, 0]}>
        <RoundedBox args={[0.52, 0.4, 0.23]} radius={0.11} smoothness={6} material={m.glossyWhite} castShadow />
        <mesh position={[0, 0.07, 0.116]} material={m.metalLight}>
          <boxGeometry args={[0.44, 0.004, 0.002]} />
        </mesh>
        <mesh position={[0, -0.04, 0.117]} material={m.goldGlow}>
          <sphereGeometry args={[0.012, 10, 10]} />
        </mesh>
      </group>
      {/* fones */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.2 + 0.05, 0.06, 0.36]} rotation={[Math.PI / 2, 0, s * 0.5]}>
          <mesh material={m.glossyWhite} castShadow>
            <sphereGeometry args={[0.07, 24, 24]} />
          </mesh>
          <mesh position={[0, 0.11, 0]} material={m.glossyWhite}>
            <capsuleGeometry args={[0.026, 0.13, 6, 16]} />
          </mesh>
          <mesh position={[0, 0, -0.06]} rotation={[Math.PI / 2, 0, 0]} material={m.softBlack}>
            <cylinderGeometry args={[0.035, 0.035, 0.02, 16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Charger() {
  const m = mats();
  const cable = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.12, 0.2),
      new THREE.Vector3(0, 0.08, 0.38),
      new THREE.Vector3(0.12, 0.035, 0.55),
      new THREE.Vector3(0.42, 0.035, 0.6),
      new THREE.Vector3(0.62, 0.035, 0.42),
      new THREE.Vector3(0.55, 0.035, 0.18),
    ]);
    return new THREE.TubeGeometry(curve, 64, 0.022, 10, false);
  }, []);
  return (
    <group>
      <group position={[0, 0.19, 0]}>
        <RoundedBox args={[0.38, 0.38, 0.38]} radius={0.06} smoothness={5} material={m.glossyWhite} castShadow />
        <mesh position={[0, -0.07, 0.191]} material={m.portDark}>
          <boxGeometry args={[0.11, 0.04, 0.01]} />
        </mesh>
        {/* pinos */}
        {[-0.07, 0.07].map((x) => (
          <mesh key={x} position={[x, 0.24, 0]} material={m.metalLight}>
            <cylinderGeometry args={[0.022, 0.022, 0.12, 16]} />
          </mesh>
        ))}
      </group>
      <mesh geometry={cable} material={m.glossyWhite} castShadow />
      <mesh position={[0.55, 0.035, 0.14]} rotation={[Math.PI / 2, 0, 0]} material={m.glossyWhite}>
        <boxGeometry args={[0.07, 0.12, 0.035]} />
      </mesh>
      <mesh position={[0.55, 0.035, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={m.metalLight}>
        <boxGeometry args={[0.045, 0.03, 0.018]} />
      </mesh>
    </group>
  );
}

export function PowerBank() {
  const m = mats();
  return (
    <group position={[0, 0.45, 0]} rotation={[-0.08, 0, 0]}>
      <RoundedBox args={[0.5, 0.88, 0.16]} radius={0.07} smoothness={5} material={m.matteBlack} castShadow />
      <mesh geometry={roundedRect(0.4, 0.2, 0.04)} position={[0, 0.22, 0.081]} material={m.softBlack} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[-0.105 + i * 0.07, 0.22, 0.083]} material={i < 3 ? m.red : m.portDark}>
          <boxGeometry args={[0.045, 0.02, 0.004]} />
        </mesh>
      ))}
      <mesh position={[0, -0.2, 0.081]} material={m.gold}>
        <boxGeometry args={[0.18, 0.012, 0.004]} />
      </mesh>
      <mesh position={[0, 0.441, 0]} material={m.portDark}>
        <boxGeometry args={[0.11, 0.004, 0.04]} />
      </mesh>
    </group>
  );
}

export const MODELS = {
  phone: Phone,
  headphones: Headphones,
  speaker: Speaker,
  pill: PillSpeaker,
  watch: Smartwatch,
  earbuds: EarbudsCase,
  charger: Charger,
  powerbank: PowerBank,
} as const;
export type ModelKey = keyof typeof MODELS;
