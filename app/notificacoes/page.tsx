import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { PushToggle, InstallButton } from "@/components/app-cta";
import { getDispatches } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { formatDateTime, timeAgo } from "@/lib/format";

export const metadata: Metadata = {
  title: "Notificações",
  description: "Avisos, novidades e promoções da Prime Tech.",
};

const TOPIC = {
  promocoes: { label: "Promoção", cls: "badge-red", icon: "tag" },
  novidades: { label: "Novidade", cls: "badge-gold", icon: "sparkles" },
  avisos: { label: "Aviso", cls: "badge-muted", icon: "info" },
} as const;

export default async function NotificationsPage() {
  const [items, { profile }] = await Promise.all([getDispatches(60), getSession()]);
  return (
    <div className="container-pt max-w-3xl pt-6 md:pt-10">
      <header className="mb-6">
        <p className="eyebrow">Fique por dentro</p>
        <h1 className="display mt-1 text-5xl font-bold">Notificações</h1>
        <p className="mt-2 text-muted">Avisos e promoções enviados pela Prime Tech.</p>
      </header>

      <section className="card mb-8 flex flex-col gap-4 p-5 md:flex-row md:items-center">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold-500/15 text-gold-400">
          <Icon name="bell" size={24} />
        </span>
        <div className="flex-1">
          <p className="font-semibold">Receba no celular, mesmo com o app fechado</p>
          <p className="text-sm text-muted">
            Ative as notificações neste dispositivo.{" "}
            {profile ? (
              <Link href="/conta" className="text-gold-400">
                Escolher tipos de aviso
              </Link>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <InstallButton />
          <PushToggle />
        </div>
      </section>

      {items.length ? (
        <ol className="relative space-y-4 border-l border-white/10 pl-6">
          {items.map((n) => {
            const t = TOPIC[n.topic];
            return (
              <li key={n.id} className="relative">
                <span className="absolute -left-[33px] top-5 grid h-4 w-4 place-items-center rounded-full bg-brand-500 ring-4 ring-ink-950" />
                <article className="card overflow-hidden">
                  {n.image_url && (
                    <div className="relative aspect-[2/1] bg-ink-800">
                      <Image src={n.image_url} alt="" fill sizes="(max-width: 768px) 100vw, 700px" className="object-cover" />
                    </div>
                  )}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`badge ${t.cls}`}>
                        <Icon name={t.icon} size={12} /> {t.label}
                      </span>
                      <time className="text-xs text-subtle" dateTime={n.sent_at} title={formatDateTime(n.sent_at)}>
                        {timeAgo(n.sent_at)}
                      </time>
                    </div>
                    <h2 className="mt-3 text-lg font-bold">{n.title}</h2>
                    <p className="mt-1 text-muted">{n.body}</p>
                    {n.link_url && n.link_url !== "/notificacoes" && (
                      <Link href={n.link_url} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-400">
                        Ver mais <Icon name="arrow-right" size={16} />
                      </Link>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="card p-10 text-center">
          <Icon name="bell" size={40} className="mx-auto text-subtle" />
          <p className="mt-3 font-semibold">Nenhuma notificação por enquanto</p>
          <p className="mt-1 text-sm text-muted">Quando a loja enviar avisos e promoções, eles aparecem aqui.</p>
        </div>
      )}
    </div>
  );
}
