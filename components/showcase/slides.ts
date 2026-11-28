import type { ModelKey } from "./models";

export interface ShowcaseItem {
  model: ModelKey;
  scale?: number;
  /** variação de cor para o celular */
  variant?: "red" | "graphite" | "titanium";
}

export interface ShowcaseSlide {
  key: string;
  category: string;
  title: string;
  kicker: string;
  subtitle: string;
  cta: string;
  items: [ShowcaseItem, ShowcaseItem, ShowcaseItem];
}

export const SLIDES: ShowcaseSlide[] = [
  {
    key: "celulares",
    category: "celulares",
    kicker: "Smartphones",
    title: "Celulares",
    subtitle: "Lacrados, com garantia e o melhor preço.",
    cta: "Ver celulares",
    items: [{ model: "phone", scale: 1.15, variant: "red" }, { model: "earbuds", scale: 1.1 }, { model: "phone", scale: 1.05, variant: "titanium" }],
  },
  {
    key: "som",
    category: "caixas-de-som",
    kicker: "Áudio potente",
    title: "Caixas de som",
    subtitle: "Graves fortes, bateria de longa duração e bluetooth.",
    cta: "Ver caixas de som",
    items: [{ model: "speaker", scale: 1.05 }, { model: "pill", scale: 1.15 }, { model: "speaker", scale: 0.8 }],
  },
  {
    key: "fones",
    category: "fones-de-ouvido",
    kicker: "Seu som, seu estilo",
    title: "Fones de ouvido",
    subtitle: "Headphones, bluetooth e TWS para o dia a dia.",
    cta: "Ver fones",
    items: [{ model: "headphones", scale: 1.05 }, { model: "earbuds", scale: 1.25 }, { model: "headphones", scale: 0.85 }],
  },
  {
    key: "smartwatches",
    category: "smartwatches",
    kicker: "Tecnologia no pulso",
    title: "Smartwatches",
    subtitle: "Saúde, notificações e estilo em um só lugar.",
    cta: "Ver smartwatches",
    items: [{ model: "watch", scale: 1.3 }, { model: "phone", scale: 1, variant: "graphite" }, { model: "watch", scale: 1.1 }],
  },
  {
    key: "energia",
    category: "carregadores",
    kicker: "Energia que não para",
    title: "Carregadores",
    subtitle: "Carregadores rápidos, cabos e power banks.",
    cta: "Ver carregadores",
    items: [{ model: "powerbank", scale: 1.1 }, { model: "charger", scale: 1.3 }, { model: "powerbank", scale: 0.9 }],
  },
];
