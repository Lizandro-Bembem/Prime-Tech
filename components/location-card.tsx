import { Icon } from "./icons";
import type { StoreSettings } from "@/lib/types";

/** Cartão "Nossa localização", no estilo do destaque do Instagram da loja. */
export function LocationCard({ settings }: { settings: StoreSettings }) {
  if (!settings.address) return null;
  const query = encodeURIComponent([settings.address, settings.city].filter(Boolean).join(", "));
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-white/[0.07] bg-gradient-to-br from-brand-800 via-ink-900 to-ink-950 p-6 md:p-10">
      <div aria-hidden className="absolute -right-10 top-1/2 hidden h-[120%] w-[38%] -translate-y-1/2 rounded-l-[2.5rem] bg-gold-500 md:block" />
      <div className="relative grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-center">
        <div>
          <p className="display text-3xl font-bold text-brand-500 md:text-4xl">Nossa</p>
          <h2 className="display text-6xl font-bold md:text-8xl">Localização</h2>
          {settings.address_reference && (
            <p className="mt-5 max-w-sm border-t border-white/20 pt-4 text-sm uppercase tracking-wide text-white/85">{settings.address_reference}</p>
          )}
        </div>
        <div className="relative rounded-2xl bg-brand-700 p-6 shadow-2xl ring-1 ring-white/10">
          <div className="absolute -top-6 left-1/2 grid h-12 w-12 -translate-x-1/2 place-items-center rounded-full bg-gold-500 text-ink-950 shadow-lg">
            <Icon name="map-pin" size={24} />
          </div>
          <p className="mt-4 text-center text-lg font-semibold uppercase leading-snug">
            {settings.address}
            {settings.city && <span className="mt-1 block text-sm font-medium normal-case text-white/75">{settings.city}</span>}
          </p>
          {settings.opening_hours && (
            <p className="mt-3 flex items-center justify-center gap-2 text-sm text-white/80">
              <Icon name="clock" size={16} /> {settings.opening_hours}
            </p>
          )}
          <a
            className="btn btn-gold mt-5 w-full"
            href={`https://www.google.com/maps/search/?api=1&query=${query}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="map-pin" size={18} /> Como chegar
          </a>
        </div>
      </div>
    </div>
  );
}
