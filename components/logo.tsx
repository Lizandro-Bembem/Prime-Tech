/* eslint-disable @next/next/no-img-element */

/** Emblema: "C" de circuito com globo, inspirado na logo da Prime Tech. */
export function LogoMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="pt-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd770" />
          <stop offset="1" stopColor="#c98a06" />
        </linearGradient>
        <radialGradient id="pt-globe" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#ff5a62" />
          <stop offset="1" stopColor="#9c0f17" />
        </radialGradient>
      </defs>
      {/* anel em C */}
      <path d="M46 14.5A23 23 0 1 0 46 49.5" fill="none" stroke="url(#pt-ring)" strokeWidth="6" strokeLinecap="round" />
      {/* globo */}
      <circle cx="30" cy="32" r="12.5" fill="url(#pt-globe)" />
      <g fill="none" stroke="#ffd9db" strokeOpacity=".75" strokeWidth="1.2">
        <ellipse cx="30" cy="32" rx="5.5" ry="12.5" />
        <path d="M17.5 32h25M19.5 25.5h21M19.5 38.5h21" />
      </g>
      {/* trilhas de circuito */}
      <g stroke="url(#pt-ring)" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M43 26h8l3-3" />
        <path d="M43.5 32h12.5" />
        <path d="M43 38h8l3 3" />
      </g>
      <g fill="#ffd770">
        <circle cx="55" cy="22" r="2.2" />
        <circle cx="58" cy="32" r="2.2" />
        <circle cx="55" cy="42" r="2.2" />
      </g>
    </svg>
  );
}

export function Logo({ logoUrl, compact = false }: { logoUrl?: string | null; compact?: boolean }) {
  if (logoUrl) {
    return <img src={logoUrl} alt="Prime Tech" className="h-10 w-auto object-contain" width={140} height={40} />;
  }
  return (
    <span className="flex items-center gap-2.5" aria-label="Prime Tech">
      <LogoMark size={compact ? 34 : 40} />
      <span className="flex flex-col leading-none">
        <span className="display text-[1.35rem] font-bold tracking-wide">
          <span className="text-white">Prime</span> <span className="text-brand-500">Tech</span>
        </span>
        {!compact && (
          <span className="mt-0.5 text-[0.55rem] font-semibold uppercase tracking-[0.28em] text-gold-400">Acessórios • Tecnologia</span>
        )}
      </span>
    </span>
  );
}
