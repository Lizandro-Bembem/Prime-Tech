"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Icon } from "@/components/icons";
import type { ProductImage } from "@/lib/types";

export function Gallery({ images, name, icon }: { images: ProductImage[]; name: string; icon?: string }) {
  const [active, setActive] = useState(0);
  const touch = useRef<number | null>(null);
  if (!images.length) {
    return (
      <div className="card grid aspect-square place-items-center bg-[radial-gradient(circle_at_50%_40%,rgb(156_15_23/.35),transparent_65%)]">
        <Icon name={icon ?? "box"} size={96} className="text-white/20" strokeWidth={1.1} />
      </div>
    );
  }
  const go = (d: number) => setActive((a) => (a + d + images.length) % images.length);
  return (
    <div className="space-y-3">
      <div
        className="card relative aspect-square overflow-hidden bg-gradient-to-b from-ink-800 to-ink-850"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        {images.map((img, i) => (
          <Image
            key={img.id}
            src={img.url}
            alt={img.alt || `${name} — foto ${i + 1}`}
            fill
            priority={i === 0}
            sizes="(max-width: 1024px) 100vw, 50vw"
            className={`object-contain p-6 transition-opacity duration-500 ${i === active ? "opacity-100" : "opacity-0"}`}
          />
        ))}
        {images.length > 1 && (
          <>
            <button className="btn btn-icon btn-ghost absolute left-3 top-1/2 -translate-y-1/2 backdrop-blur" onClick={() => go(-1)} aria-label="Foto anterior">
              <Icon name="chevron-left" />
            </button>
            <button className="btn btn-icon btn-ghost absolute right-3 top-1/2 -translate-y-1/2 backdrop-blur" onClick={() => go(1)} aria-label="Próxima foto">
              <Icon name="chevron-right" />
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setActive(i)}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 bg-ink-800 transition ${i === active ? "border-brand-500" : "border-transparent opacity-60 hover:opacity-100"}`}
              aria-label={`Ver foto ${i + 1}`}
              aria-current={i === active}
            >
              <Image src={img.url} alt="" fill sizes="80px" className="object-contain p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
