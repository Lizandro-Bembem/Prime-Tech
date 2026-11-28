import Link from "next/link";
import { Icon } from "./icons";
import { Logo } from "./logo";
import type { StoreSettings } from "@/lib/types";
import { formatPhone, whatsappNumber } from "@/lib/format";

export function SiteFooter({ settings }: { settings: StoreSettings }) {
  const number = whatsappNumber(settings.whatsapp_number);
  const wa = number ? `https://wa.me/${number}` : settings.whatsapp_link;
  return (
    <footer className="mt-20 border-t border-white/[0.06] bg-ink-950/60">
      <div className="container-pt grid gap-10 py-12 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Logo logoUrl={settings.logo_url} />
          {settings.about && <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">{settings.about}</p>}
          <div className="mt-5 flex gap-2">
            {settings.instagram_handle && (
              <a
                href={`https://instagram.com/${settings.instagram_handle}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-icon btn-ghost"
                aria-label={`Instagram @${settings.instagram_handle}`}
              >
                <Icon name="instagram" />
              </a>
            )}
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-icon btn-ghost text-[#25d366]" aria-label="WhatsApp">
                <Icon name="whatsapp" />
              </a>
            )}
          </div>
        </div>
        <div>
          <h3 className="eyebrow mb-4">Navegação</h3>
          <ul className="space-y-2.5 text-sm text-muted">
            {[
              ["/catalogo", "Catálogo"],
              ["/categorias", "Categorias"],
              ["/permutas", "Permutas"],
              ["/notificacoes", "Notificações"],
              ["/carrinho", "Carrinho"],
              ["/conta", "Minha conta"],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className="hover:text-white">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="eyebrow mb-4">Onde estamos</h3>
          <address className="space-y-3 text-sm not-italic text-muted">
            {settings.address && (
              <p className="flex gap-2">
                <Icon name="map-pin" size={18} className="mt-0.5 shrink-0 text-brand-400" />
                <span>
                  {settings.address}
                  {settings.city && <>, {settings.city}</>}
                  {settings.address_reference && <span className="mt-1 block text-subtle">{settings.address_reference}</span>}
                </span>
              </p>
            )}
            {settings.opening_hours && (
              <p className="flex gap-2">
                <Icon name="clock" size={18} className="mt-0.5 shrink-0 text-brand-400" />
                {settings.opening_hours}
              </p>
            )}
            {settings.whatsapp_number && (
              <p className="flex gap-2">
                <Icon name="whatsapp" size={18} className="mt-0.5 shrink-0 text-[#25d366]" />
                {formatPhone(settings.whatsapp_number)}
              </p>
            )}
            {settings.contact_email && (
              <p className="flex gap-2">
                <Icon name="mail" size={18} className="mt-0.5 shrink-0 text-brand-400" />
                {settings.contact_email}
              </p>
            )}
          </address>
        </div>
      </div>
      <div className="border-t border-white/[0.05] py-5 text-center text-xs text-subtle">
        © {new Date().getFullYear()} {settings.store_name}. Todos os direitos reservados.
      </div>
    </footer>
  );
}
