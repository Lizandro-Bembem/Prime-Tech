import type { Metadata } from "next";
import { Icon } from "@/components/icons";
import { TradeForm } from "@/components/trade-form";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { whatsappUrl } from "@/lib/whatsapp";
import { formatPhone } from "@/lib/format";

export const metadata: Metadata = {
  title: "Permutas",
  description: "A Prime Tech trabalha com permutas. Ofereça seu aparelho e receba uma avaliação pelo WhatsApp.",
  alternates: { canonical: "/permutas" },
};

export default async function TradePage() {
  const [{ profile }, settings] = await Promise.all([getSession(), getSettings()]);
  const quick = whatsappUrl(settings, "Olá! Tenho interesse em realizar uma permuta. Podem me ajudar?");

  return (
    <div className="container-pt pt-6 md:pt-10">
      <section className="relative overflow-hidden rounded-[1.75rem] border border-white/[0.07] bg-gradient-to-br from-brand-800 via-ink-900 to-ink-950 p-6 md:p-12">
        <div aria-hidden className="absolute -right-36 -top-36 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(closest-side,rgb(242_173_18/.22),transparent)]" />
        <div className="relative max-w-2xl">
          <p className="eyebrow">Troque seu aparelho</p>
          <h1 className="display mt-2 text-5xl font-bold md:text-7xl">
            Trabalhamos com <span className="text-gold-400">permutas</span>
          </h1>
          <p className="mt-4 text-lg text-white/80">
            Use seu celular, smartwatch ou outro equipamento como parte do pagamento. Envie os dados e fotos do produto, nossa equipe avalia e
            responde pelo WhatsApp.
          </p>
          {quick && (
            <a href={quick.url} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-6">
              <Icon name="whatsapp" size={20} /> Conversar sobre permuta
            </a>
          )}
        </div>
      </section>

      <section className="mt-10 grid gap-3 md:grid-cols-3">
        {[
          ["edit", "1. Conte sobre o produto", "Marca, modelo, estado de conservação e fotos."],
          ["whatsapp", "2. Envie pelo WhatsApp", "A mensagem vai pronta com todas as informações."],
          ["swap", "3. Receba a avaliação", "A loja avalia e faz a proposta de permuta."],
        ].map(([icon, title, text]) => (
          <div key={title} className="card flex gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gold-500/15 text-gold-400">
              <Icon name={icon} size={22} />
            </span>
            <div>
              <h2 className="font-bold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="section-title mb-5">Proposta de permuta</h2>
          <TradeForm userId={profile?.id ?? null} defaultName={profile?.full_name || profile?.username || ""} defaultPhone={profile?.phone ? formatPhone(profile.phone) : ""} />
        </div>
        <aside className="card h-fit space-y-3 p-5 text-sm text-muted">
          <h3 className="font-bold text-white">Dicas para uma boa avaliação</h3>
          <p>• Fotos nítidas da frente, traseira e laterais.</p>
          <p>• Informe a saúde da bateria e se há caixa e acessórios.</p>
          <p>• Descreva arranhões, trincas ou defeitos com sinceridade.</p>
          <p className="pt-2 text-xs text-subtle">A avaliação final é feita presencialmente na loja.</p>
        </aside>
      </section>
    </div>
  );
}
