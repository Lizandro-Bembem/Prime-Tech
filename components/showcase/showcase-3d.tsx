"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { SLIDES } from "./slides";
import type { SceneControls } from "./scene";

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => <SceneLoading />,
});

function SceneLoading() {
  return (
    <div className="grid h-full place-items-center">
      <div className="flex flex-col items-center gap-3 text-muted">
        <LogoMark size={56} className="animate-pulse" />
        <span className="text-xs uppercase tracking-[0.3em]">Carregando vitrine</span>
      </div>
    </div>
  );
}

const AUTOPLAY_MS = 6500;

/**
 * Vitrine 3D: prato giratório com equipamentos em 3D (inspirado no vídeo de
 * referência). Integrada ao catálogo: cada cena leva à categoria correspondente.
 */
export function Showcase3D({
  counts = {},
  variant = "hero",
  onSelectCategory,
}: {
  counts?: Record<string, number>;
  variant?: "hero" | "catalog";
  onSelectCategory?: (slug: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [quality, setQuality] = useState<"high" | "low">("high");
  const [mounted, setMounted] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const scrollingRef = useRef(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const controls = useRef<SceneControls>({ dragVelocity: 0, dragging: false, dragDelta: 0 });
  const drag = useRef<{ x: number; t: number; moved: boolean } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    const cores = navigator.hardwareConcurrency ?? 4;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4;
    // Celulares e aparelhos modestos: qualidade leve (sem sombras em tempo real, menos pixels)
    const small = window.matchMedia("(max-width: 820px)").matches;
    if (small || cores <= 4 || mem <= 3) setQuality("low");
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Só renderiza quando a vitrine está visível e a aba ativa (economia de bateria)
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let inView = false;
    const update = () => setVisible(inView && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      update();
    }, { rootMargin: "120px" });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  // Monta o 3D só depois que a página terminou de carregar e o aparelho está livre:
  // a página fica utilizável na hora e o 3D aparece logo em seguida.
  useEffect(() => {
    if (!visible || mounted) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
    let idle: number | undefined;
    const t = setTimeout(() => {
      if (w.requestIdleCallback) idle = w.requestIdleCallback(() => setMounted(true), { timeout: 1500 });
      else setMounted(true);
    }, 350);
    return () => {
      clearTimeout(t);
      if (idle !== undefined) w.cancelIdleCallback?.(idle);
    };
  }, [visible, mounted]);

  // Pausa o 3D enquanto a página rola (a rolagem fica lisa no celular)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (!scrollingRef.current) {
        scrollingRef.current = true;
        setScrolling(true);
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        scrollingRef.current = false;
        setScrolling(false);
      }, 160);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      clearTimeout(timer);
    };
  }, []);

  const go = useCallback((dir: number) => setIndex((i) => (i + dir + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    if (!visible || paused || reduced) return;
    const id = setInterval(() => go(1), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [visible, paused, reduced, go, index]);

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, t: performance.now(), moved: false };
    controls.current.dragging = true;
    setPaused(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const now = performance.now();
    const dt = Math.max(1, now - drag.current.t);
    if (Math.abs(dx) > 2) drag.current.moved = true;
    controls.current.dragDelta += dx * 0.01;
    controls.current.dragVelocity = ((dx * 0.01) / dt) * 1000 * 0.6;
    drag.current.x = e.clientX;
    drag.current.t = now;
  };
  const endDrag = () => {
    drag.current = null;
    controls.current.dragging = false;
    setTimeout(() => setPaused(false), 2500);
  };

  const slide = SLIDES[index];
  const count = counts[slide.category];
  const hero = variant === "hero";

  return (
    <section
      ref={wrapRef}
      className={`@container relative isolate overflow-hidden rounded-[1.75rem] border border-white/[0.07] ${hero ? "min-h-[560px] md:min-h-[600px]" : "min-h-[500px] md:min-h-[540px]"}`}
      aria-roledescription="carrossel"
      aria-label="Vitrine 3D de equipamentos"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* fundo: arco vermelho com brilho, como o palco do vídeo de referência */}
      <div aria-hidden className="absolute inset-0 -z-10 bg-ink-900" />
      <div
        aria-hidden
        className="absolute inset-x-[-10%] bottom-[-35%] -z-10 h-[95%] rounded-[50%] opacity-90"
        style={{ background: "radial-gradient(closest-side, rgb(156 15 23 / .85), rgb(74 11 15 / .55) 55%, transparent 78%)" }}
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(600px_200px_at_50%_0%,rgb(242_173_18/.10),transparent)]" />

      {/* título grande atrás do prato */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-0 px-5 pt-6 text-center md:pt-8">
        <p key={`k-${slide.key}`} className="eyebrow animate-fade-up">
          {String(index + 1).padStart(2, "0")} · {slide.kicker}
        </p>
        <h2
          key={`t-${slide.key}`}
          className="display mt-2 animate-fade-up text-[clamp(2.4rem,12cqw,5.8rem)] font-bold text-white/95 [text-shadow:0_10px_40px_rgb(0_0_0/.5)]"
        >
          {slide.title}
        </h2>
        <p key={`s-${slide.key}`} className="mx-auto mt-2 max-w-md animate-fade-up text-sm text-muted md:text-base">
          {slide.subtitle}
        </p>
      </div>

      {/* canvas 3D */}
      <div
        className="absolute inset-x-0 bottom-[84px] top-[150px] z-10 cursor-grab touch-pan-y active:cursor-grabbing md:top-[170px]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerLeave={() => drag.current && endDrag()}
      >
        {mounted ? (
          <Scene slideIndex={index} controls={controls} active={visible && (!scrolling || quality === "high")} reduced={reduced} quality={quality} />
        ) : (
          <SceneLoading />
        )}
      </div>

      {/* controles */}
      <div className="absolute inset-x-0 bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 px-4 pb-4 md:px-6 md:pb-5">
        <div className="flex items-center gap-2">
          <button className="btn btn-icon btn-ghost" onClick={() => go(-1)} aria-label="Anterior">
            <Icon name="chevron-left" />
          </button>
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Escolher cena">
            {SLIDES.map((s, i) => (
              <button
                key={s.key}
                role="tab"
                aria-selected={i === index}
                aria-label={s.title}
                onClick={() => setIndex(i)}
                className="grid h-6 place-items-center px-0.5"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-500 ${i === index ? "w-7 bg-brand-500" : "w-1.5 bg-white/30"}`}
                />
              </button>
            ))}
          </div>
          <button className="btn btn-icon btn-ghost" onClick={() => go(1)} aria-label="Próximo">
            <Icon name="chevron-right" />
          </button>
        </div>
        {onSelectCategory ? (
          <button className="btn btn-primary" onClick={() => onSelectCategory(slide.category)}>
            {slide.cta}
            {typeof count === "number" && <span className="badge bg-white/15 text-white">{count}</span>}
            <Icon name="arrow-right" size={18} />
          </button>
        ) : (
          <Link className="btn btn-primary" href={`/catalogo?categoria=${slide.category}`}>
            {slide.cta}
            {typeof count === "number" && <span className="badge bg-white/15 text-white">{count}</span>}
            <Icon name="arrow-right" size={18} />
          </Link>
        )}
      </div>
      <p className="pointer-events-none absolute right-4 top-4 z-20 hidden items-center gap-1.5 text-[0.7rem] text-subtle md:flex">
        <Icon name="rotate-3d" size={14} /> Arraste para girar
      </p>
    </section>
  );
}
