"use client";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import { MODELS, mats } from "./models";
import { SLIDES } from "./slides";

export interface SceneControls {
  /** velocidade extra vinda do arraste (rad/s) */
  dragVelocity: number;
  dragging: boolean;
  dragDelta: number;
}

const RADIUS = 1.02;
const OUT_TIME = 0.42;
const IN_TIME = 0.85;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const easeOutBounce = (t: number) => {
  const n1 = 7.5625;
  const d1 = 2.75;
  if (t < 1 / d1) return n1 * t * t;
  if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
  if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
  return n1 * (t -= 2.625 / d1) * t + 0.984375;
};

interface Anim {
  phase: "in" | "out" | "idle";
  /** instante (ms) em que a fase começou */
  start: number;
}
const now = () => performance.now();
const elapsed = (a: Anim) => (now() - a.start) / 1000;

/** Item sobre o prato: entra "caindo" com quique e sai encolhendo. */
function ShowcaseItem({ index, anim, reduced, children, scale }: { index: number; anim: MutableRefObject<Anim>; reduced: boolean; children: React.ReactNode; scale: number }) {
  const ref = useRef<THREE.Group>(null);
  const angle = (index / 3) * Math.PI * 2;
  useFrame((state) => {
    const g = ref.current;
    if (!g) return;
    const { phase } = anim.current;
    const t = elapsed(anim.current);
    let y = 0;
    let s = 1;
    let spin = 0;
    if (reduced) {
      s = phase === "out" ? 1 - clamp01(t / OUT_TIME) : clamp01(t / 0.3);
    } else if (phase === "in") {
      const p = clamp01((t - index * 0.09) / IN_TIME);
      y = (1 - easeOutBounce(p)) * 2.4;
      s = 0.55 + 0.45 * easeOutBack(clamp01(p * 1.3));
      spin = (1 - p) * 1.2;
    } else if (phase === "out") {
      const p = clamp01(t / OUT_TIME);
      s = 1 - p * p;
      y = p * 0.35;
      spin = -p * 1.4;
    } else {
      // flutuação sutil
      y = Math.sin(state.clock.elapsedTime * 1.3 + index * 2.1) * 0.025;
    }
    g.position.y = y;
    g.scale.setScalar(Math.max(0.0001, s * scale));
    g.rotation.y = -angle + spin;
  });
  return (
    <group position={[Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS]}>
      <group ref={ref}>{children}</group>
    </group>
  );
}

function Turntable({ slideIndex, controls, reduced }: { slideIndex: number; controls: MutableRefObject<SceneControls>; reduced: boolean }) {
  const table = useRef<THREE.Group>(null);
  const [shown, setShown] = useState(slideIndex);
  const target = useRef(slideIndex);
  const anim = useRef<Anim>({ phase: "in", start: now() });
  const boost = useRef(0);
  const m = mats();

  useEffect(() => {
    target.current = slideIndex;
    if (slideIndex !== shown && anim.current.phase !== "out") {
      anim.current = { phase: "out", start: now() };
      boost.current = reduced ? 0 : 2.6;
    }
  }, [slideIndex, shown, reduced]);

  useFrame((_, dt) => {
    // Rotação usa o delta do quadro; as transições usam o relógio real,
    // assim os produtos assentam no tempo certo mesmo em aparelhos lentos.
    const delta = Math.min(dt, 0.1);
    const a = anim.current;
    const t = elapsed(a);
    if (a.phase === "out" && t >= OUT_TIME) {
      anim.current = { phase: "in", start: now() };
      setShown(target.current);
    } else if (a.phase === "in" && t >= IN_TIME + 0.4) {
      anim.current = { phase: "idle", start: now() };
    }
    // Rotação contínua + impulso na troca + arraste do usuário
    const c = controls.current;
    boost.current *= Math.exp(-delta * 2.2);
    const base = reduced ? 0.06 : 0.32;
    if (table.current) {
      if (c.dragging) {
        table.current.rotation.y += c.dragDelta;
        c.dragDelta = 0;
      } else {
        c.dragVelocity *= Math.exp(-delta * 2.5);
        table.current.rotation.y += (base + boost.current + c.dragVelocity) * delta;
      }
    }
  });

  const slide = SLIDES[shown];
  const ringGeo = useMemo(() => new THREE.TorusGeometry(1.86, 0.018, 12, 160), []);

  return (
    <group ref={table} position={[0, -0.1, 0]}>
      {/* prato giratório */}
      <mesh receiveShadow castShadow position={[0, -0.09, 0]}>
        <cylinderGeometry args={[1.88, 1.92, 0.18, 96]} />
        <meshStandardMaterial color="#17171c" metalness={0.55} roughness={0.38} />
      </mesh>
      <mesh receiveShadow position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.84, 96]} />
        <meshStandardMaterial color="#1d1d23" metalness={0.35} roughness={0.5} />
      </mesh>
      {/* anel de LED vermelho na borda */}
      <mesh geometry={ringGeo} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={m.red} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <torusGeometry args={[1.2, 0.006, 8, 120]} />
        <meshStandardMaterial color="#e2ad45" metalness={1} roughness={0.3} />
      </mesh>
      {slide.items.map((it, i) => {
        const Model = MODELS[it.model];
        return (
          <ShowcaseItem key={`${slide.key}-${i}`} index={i} anim={anim} reduced={reduced} scale={it.scale ?? 1}>
            {it.model === "phone" ? <MODELS.phone color={it.variant ?? "red"} /> : <Model />}
          </ShowcaseItem>
        );
      })}
    </group>
  );
}

/** Limita a taxa de quadros no modo "demand" (celular). */
function FrameLimiter({ fps }: { fps: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
    const id = setInterval(() => invalidate(), 1000 / fps);
    return () => clearInterval(id);
  }, [fps, invalidate]);
  return null;
}

/** Sombra suave pré-desenhada (custo zero por quadro) para o modo leve. */
function BlobShadow() {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,0.75)");
    g.addColorStop(0.55, "rgba(0,0,0,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }, []);
  return (
    <mesh position={[0, -0.3, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[5.4, 5.4]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} />
    </mesh>
  );
}

/** Ajusta a câmera para caber o prato em qualquer proporção de tela. */
function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const vFov = THREE.MathUtils.degToRad(cam.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const needHalfWidth = 2.35;
    const dist = Math.max(5.6, needHalfWidth / Math.tan(hFov / 2));
    cam.position.set(0, 1.55 + (dist - 5.6) * 0.12, dist);
    cam.lookAt(0, 0.55, 0);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export default function ShowcaseScene({
  slideIndex,
  controls,
  active,
  reduced,
  quality,
}: {
  slideIndex: number;
  controls: MutableRefObject<SceneControls>;
  active: boolean;
  reduced: boolean;
  quality: "high" | "low";
}) {
  return (
    <Canvas
      // celular: desenha a 30 quadros/s sob demanda (metade do trabalho); parado quando fora da tela ou rolando
      frameloop={!active ? "never" : quality === "high" ? "always" : "demand"}
      dpr={quality === "high" ? [1, 1.75] : [1, 1.25]}
      shadows={quality === "high"}
      gl={{ antialias: quality === "high", alpha: true, powerPreference: quality === "high" ? "high-performance" : "low-power" }}
      camera={{ fov: 32, position: [0, 1.6, 5.6], near: 0.1, far: 50 }}
      fallback={<div className="grid h-full place-items-center text-sm text-muted">Seu navegador não suporta 3D.</div>}
      aria-label="Vitrine 3D com equipamentos girando"
      role="img"
    >
      <ResponsiveCamera />
      {quality === "low" && active && <FrameLimiter fps={30} />}
      <ambientLight intensity={quality === "high" ? 0.35 : 0.55} />
      <directionalLight
        position={[3.5, 6, 4]}
        intensity={2.2}
        castShadow={quality === "high"}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0004}
      />
      {/* luzes de recorte nas cores da marca */}
      <pointLight position={[-3.2, 1.8, -1.5]} intensity={14} color="#e01b26" distance={9} />
      <pointLight position={[3.2, 1.2, -2]} intensity={8} color="#f2ad12" distance={9} />
      {quality === "high" && <spotLight position={[0, 5, 2]} angle={0.5} penumbra={0.9} intensity={18} color="#ffffff" />}

      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.4} position={[0, 4, 3]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#ff3b45" position={[-5, 1, -1]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#ffc94a" position={[5, 1, -1]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="ring" intensity={1.5} position={[0, 2, -5]} scale={3} />
      </Environment>

      <Turntable slideIndex={slideIndex} controls={controls} reduced={reduced} />
      {quality === "high" ? (
        <ContactShadows position={[0, -0.29, 0]} opacity={0.7} scale={7} blur={2.6} far={1.4} resolution={512} color="#000000" />
      ) : (
        <BlobShadow />
      )}
    </Canvas>
  );
}
