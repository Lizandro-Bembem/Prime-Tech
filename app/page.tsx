import Link from "next/link";
import { Icon } from "@/components/icons";
import { Showcase3D } from "@/components/showcase/showcase-3d";
import { ProductGrid } from "@/components/product/product-card";
import { AppCta } from "@/components/app-cta";
import { LocationCard } from "@/components/location-card";
import { Reveal } from "@/components/reveal";
import { getCategories, getCategoryCounts, getFeaturedProducts, getLatestProducts, getSettings } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { whatsappNumber } from "@/lib/format";

export default async function HomePage() {
  const [settings, categories, countsById, featured, latest, { profile }] = await Promise.all([
    getSettings(),
    getCategories(),
    getCategoryCounts(),
    getFeaturedProducts(8),
    getLatestProducts(8),
    getSession(),
  ]);
  const counts = Object.fromEntries(categories.map((c) => [c.slug, countsById[c.id] ?? 0]));
  const highlight = featured.length ? featured : latest;
  const number = whatsappNumber(settings.whatsapp_number);
  const wa = number ? `https://wa.me/${number}` : settings.whatsapp_link;

  return (
    <>
      {/* Apresentação */}
      <section className="container-pt pt-6 md:pt-10">
        <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="min-w-0 animate-fade-up">
            <p className="eyebrow flex items-center gap-2">
              <Icon name="map-pin" size={14} /> {settings.city || "Salvador – BA"}
            </p>
            <h1 className="display mt-3 text-[clamp(2.8rem,7vw,5.2rem)] font-bold">
              Tecnologia de ponta <br className="hidden sm:block" />
              <span className="text-brand-500">te esperando</span>
            </h1>
            <p className="mt-4 max-w-xl text-base text-muted md:text-lg">
              {settings.tagline ?? "Acessórios • Tecnologia"} — celulares lacrados com garantia, fones, caixas de som, carregadores,
              smartwatches e tudo para proteger e personalizar seu celular.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/catalogo" className="btn btn-primary">
                Ver catálogo <Icon name="arrow-right" size={18} />
              </Link>
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
                  <Icon name="whatsapp" size={18} /> Peça pelo WhatsApp
                </a>
              )}
            </div>
            <ul className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
              {[
                ["sparkles", "Qualidade + preço justo"],
                ["shield", "Proteja e personalize seu celular"],
                ["map-pin", "Atendimento local"],
                ["whatsapp", "Peça pelo WhatsApp"],
              ].map(([icon, label]) => (
                <li key={label} className="chip shrink-0 !cursor-default">
                  <Icon name={icon} size={16} className="text-gold-400" /> {label}
                </li>
              ))}
            </ul>
          </div>

          {/* Vitrine 3D */}
          <div className="min-w-0">
            <Showcase3D counts={counts} />
          </div>
        </div>
      </section>

      {/* Categorias */}
      {categories.length > 0 && (
        <Reveal as="section" className="container-pt mt-14">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Navegue por tipo</p>
              <h2 className="section-title mt-1">Categorias</h2>
            </div>
            <Link href="/categorias" className="text-sm font-semibold text-gold-400 hover:text-gold-300">
              Ver todas
            </Link>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-4 md:px-0 lg:grid-cols-7">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/categorias/${c.slug}`}
                className="card group flex w-32 shrink-0 snap-start flex-col items-center gap-3 p-4 text-center transition hover:border-brand-500/40 md:w-auto"
              >
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-600/30 to-brand-900/30 text-brand-300 transition group-hover:scale-110 group-hover:text-white">
                  <Icon name={c.icon} size={26} />
                </span>
                <span className="text-sm font-semibold leading-tight">{c.name}</span>
                <span className="text-xs text-subtle">{counts[c.slug] ?? 0} itens</span>
              </Link>
            ))}
          </div>
        </Reveal>
      )}

      {/* Produtos em evidência */}
      <section className="container-pt mt-14">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="eyebrow">{featured.length ? "Selecionados para você" : "Acabaram de chegar"}</p>
            <h2 className="section-title mt-1">{featured.length ? "Destaques" : "Novidades"}</h2>
          </div>
          <Link href="/catalogo" className="text-sm font-semibold text-gold-400 hover:text-gold-300">
            Ver catálogo
          </Link>
        </div>
        {highlight.length ? (
          <ProductGrid products={highlight} settings={settings} />
        ) : (
          <div className="card p-10 text-center">
            <Icon name="box" size={40} className="mx-auto text-subtle" />
            <p className="mt-3 font-semibold">Os produtos aparecerão aqui em breve.</p>
            {profile?.role === "admin" ? (
              <Link href="/admin/produtos/novo" className="btn btn-primary mt-5">
                <Icon name="plus" size={18} /> Cadastrar primeiro produto
              </Link>
            ) : (
              <p className="mt-1 text-sm text-muted">Enquanto isso, fale com a gente pelo WhatsApp.</p>
            )}
          </div>
        )}
      </section>

      {/* Diferenciais */}
      <Reveal as="section" stagger className="container-pt mt-16 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["phone", "Celulares lacrados", "Com garantia e o melhor preço."],
          ["shield", "Proteção completa", "Capas, películas e blindagem para o seu aparelho."],
          ["truck", "Atendimento express", "Peça pelo WhatsApp e retire na loja."],
          ["swap", "Permutas", "Use seu aparelho como parte do pagamento."],
        ].map(([icon, title, text]) => (
          <div key={title} className="card flex gap-4 p-5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-400">
              <Icon name={icon} size={22} />
            </span>
            <div>
              <h3 className="font-bold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          </div>
        ))}
      </Reveal>

      {/* Permutas */}
      <Reveal as="section" className="container-pt mt-16">
        <div className="card relative grid items-center gap-6 overflow-hidden p-6 md:grid-cols-[1fr_auto] md:p-10">
          <div aria-hidden className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_80%_50%,rgb(242_173_18/.18),transparent_60%)]" />
          <div className="relative">
            <p className="eyebrow">Troque e economize</p>
            <h2 className="section-title mt-2">
              Trabalhamos com <span className="text-gold-400">permutas</span>
            </h2>
            <p className="mt-3 max-w-xl text-muted">Tem um aparelho parado? Envie os dados e fotos e a gente avalia sua proposta pelo WhatsApp.</p>
          </div>
          <Link href="/permutas" className="btn btn-gold relative">
            <Icon name="swap" size={18} /> Propor permuta
          </Link>
        </div>
      </Reveal>

      <Reveal as="section" className="container-pt mt-16">
        <LocationCard settings={settings} />
      </Reveal>

      <Reveal as="section" className="container-pt mt-16">
        <AppCta />
      </Reveal>
    </>
  );
}
