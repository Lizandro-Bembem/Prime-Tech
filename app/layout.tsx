import type { Metadata, Viewport } from "next";
import { Montserrat, Oswald } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { SiteHeader } from "@/components/site-header";
import { TabBar } from "@/components/tab-bar";
import { SiteFooter } from "@/components/site-footer";
import { HideOnAdmin } from "@/components/hide-on-admin";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { SITE_URL, isSupabaseConfigured } from "@/lib/env";
import { whatsappNumber } from "@/lib/format";

const oswald = Oswald({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-oswald", display: "swap" });
const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-montserrat", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Prime Tech — Acessórios e Tecnologia em Salvador", template: "%s | Prime Tech" },
  description:
    "Celulares lacrados com garantia, fones, caixas de som, carregadores, smartwatches e acessórios. Qualidade + preço justo. Atendimento em Cajazeiras, Salvador, e pedidos pelo WhatsApp.",
  applicationName: "Prime Tech",
  keywords: ["Prime Tech", "acessórios de celular", "celulares", "fones de ouvido", "caixa de som", "carregador", "smartwatch", "Salvador", "Cajazeiras"],
  appleWebApp: { capable: true, title: "Prime Tech", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Prime Tech",
    images: [{ url: "/icons/og.png", width: 1200, height: 630, alt: "Prime Tech — Acessórios e Tecnologia" }],
  },
  twitter: { card: "summary_large_image" },
};

// Dados do catálogo e da sessão sempre atualizados (alterações do painel aparecem na hora)
export const dynamic = "force-dynamic";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#08080a",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [{ profile }, settings] = await Promise.all([getSession(), getSettings()]);
  const user = profile
    ? { username: profile.username, name: profile.full_name?.split(" ")[0] || profile.username, isAdmin: profile.role === "admin" }
    : null;

  const storeJsonLd = {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    name: settings.store_name,
    url: SITE_URL,
    image: `${SITE_URL}/icons/icon-512.png`,
    description: settings.about ?? undefined,
    address: settings.address
      ? { "@type": "PostalAddress", streetAddress: settings.address, addressLocality: "Salvador", addressRegion: "BA", addressCountry: "BR" }
      : undefined,
    telephone: whatsappNumber(settings.whatsapp_number) ? `+${whatsappNumber(settings.whatsapp_number)}` : undefined,
    sameAs: settings.instagram_handle ? [`https://instagram.com/${settings.instagram_handle}`] : undefined,
  };

  return (
    <html lang="pt-BR" className={`${oswald.variable} ${montserrat.variable}`}>
      <body className="has-tabbar">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-black">
          Pular para o conteúdo
        </a>
        <Providers userId={profile?.id ?? null}>
          {!isSupabaseConfigured && (
            <div className="bg-gold-500 px-4 py-2 text-center text-xs font-semibold text-black">
              Modo de configuração: defina as variáveis do Supabase no arquivo .env.local para ativar o banco de dados.
            </div>
          )}
          <SiteHeader user={user} logoUrl={settings.logo_url} />
          <main id="conteudo" className="min-h-[60vh]">
            {children}
          </main>
          <HideOnAdmin>
            <SiteFooter settings={settings} />
          </HideOnAdmin>
          <TabBar loggedIn={!!profile} isAdmin={profile?.role === "admin"} />
        </Providers>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(storeJsonLd) }} />
      </body>
    </html>
  );
}
