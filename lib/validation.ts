import { z } from "zod";
import { slugify } from "./format";

/** Só endereços http/https (bloqueia "javascript:" e similares em links e imagens). */
const webUrl = z.url({ protocol: /^https?$/, error: "Informe um endereço válido (https://…)" });

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, ""))
  .refine((v) => /^[0-9]{10,13}$/.test(v), "Informe um telefone válido com DDD");

const optionalPhone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v.replace(/\D/g, "") : ""))
  .refine((v) => v === "" || /^[0-9]{10,13}$/.test(v), "Informe um telefone válido com DDD")
  .transform((v) => v || null);

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_.]{3,30}$/, "Use de 3 a 30 caracteres: letras, números, ponto ou _");

export const email = z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido")).pipe(z.string().max(160));

export const password = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres")
  .max(72, "A senha pode ter no máximo 72 caracteres")
  .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), "Use letras e números na senha");

export const signUpSchema = z
  .object({
    username,
    email,
    phone,
    password,
    confirmPassword: z.string(),
    fullName: z.string().trim().max(120).optional().default(""),
  })
  .refine((d) => d.password === d.confirmPassword, { message: "As senhas não conferem", path: ["confirmPassword"] });

export const signInSchema = z.object({
  identifier: z.string().trim().min(3, "Informe seu usuário ou e-mail").max(160),
  password: z.string().min(1, "Informe sua senha").max(72),
});

export const forgotSchema = z.object({ email });

export const resetSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { message: "As senhas não conferem", path: ["confirmPassword"] });

export const profileSchema = z.object({
  username,
  fullName: z.string().trim().max(120).optional().default(""),
  phone,
});

export const specSchema = z.object({
  label: z.string().trim().min(1).max(40),
  value: z.string().trim().min(1).max(160),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome do produto").max(120),
    slug: z.string().trim().optional().default(""),
    categoryId: z.uuid("Escolha uma categoria"),
    brand: z.string().trim().max(60).optional().default(""),
    model: z.string().trim().max(80).optional().default(""),
    price: z.coerce.number("Informe o preço").min(0, "Preço inválido").max(9_999_999),
    compareAtPrice: z
      .union([z.literal(""), z.coerce.number().min(0)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    description: z.string().trim().max(5000).optional().default(""),
    additionalInfo: z.string().trim().max(3000).optional().default(""),
    stockStatus: z.enum(["in_stock", "low_stock", "out_of_stock", "on_order"]),
    featured: z.boolean().default(false),
    active: z.boolean().default(true),
    specs: z.array(specSchema).max(30).default([]),
    images: z
      .array(z.object({ url: webUrl, path: z.string().max(300).nullable().optional(), alt: z.string().max(160).optional() }))
      .max(10, "Máximo de 10 imagens")
      .default([]),
  })
  .transform((d) => ({ ...d, slug: slugify(d.slug || d.name) }))
  .refine((d) => d.slug.length >= 2, { message: "Slug inválido", path: ["slug"] })
  .refine((d) => d.compareAtPrice === null || d.compareAtPrice > d.price, {
    message: "O preço 'de' precisa ser maior que o preço atual",
    path: ["compareAtPrice"],
  });

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:\d{2})?$/, "Horário inválido");

export const notificationSchema = z
  .object({
    title: z.string().trim().min(2, "Informe o título").max(80, "Título muito longo (máx. 80)"),
    body: z.string().trim().min(2, "Informe a descrição").max(300, "Descrição muito longa (máx. 300)"),
    imageUrl: z.union([z.literal(""), webUrl]).optional().transform((v) => v || null),
    linkUrl: z
      .string()
      .trim()
      .optional()
      .transform((v) => v || "/notificacoes")
      .refine((v) => /^\/[^\s]*$/.test(v) && !v.startsWith("//"), "Use um caminho interno, ex.: /catalogo"),
    topic: z.enum(["promocoes", "novidades", "avisos"]),
    scheduleType: z.enum(["once", "daily", "weekly", "interval"]),
    startDate: dateStr,
    sendTime: timeStr,
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).default([]),
    intervalDays: z
      .union([z.literal(""), z.coerce.number().int().min(1).max(365)])
      .optional()
      .transform((v) => (v === "" || v === undefined ? null : v)),
    endDate: z.union([z.literal(""), dateStr]).optional().transform((v) => v || null),
  })
  .refine((d) => d.scheduleType !== "weekly" || d.weekdays.length > 0, {
    message: "Escolha pelo menos um dia da semana",
    path: ["weekdays"],
  })
  .refine((d) => d.scheduleType !== "interval" || d.intervalDays !== null, {
    message: "Informe o intervalo em dias",
    path: ["intervalDays"],
  })
  .refine((d) => d.scheduleType === "once" || !d.endDate || d.endDate >= d.startDate, {
    message: "A data de encerramento deve ser depois do início",
    path: ["endDate"],
  });

export const adminCreateSchema = z.object({
  fullName: z.string().trim().min(3, "Informe o nome completo").max(120),
  username,
  email,
  phone,
  password,
  confirmPrimaryPassword: z.string().min(1, "Confirme a sua senha de administrador principal").max(72),
});

export const adminPromoteSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  confirmPrimaryPassword: z.string().min(1, "Confirme a sua senha de administrador principal").max(72),
});

export const adminRemoveSchema = z.object({
  targetId: z.uuid(),
  confirmPassword: z.string().min(1, "Confirme a sua senha").max(72),
});

export const tradeSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(120),
  phone: optionalPhone,
  product: z.string().trim().min(2, "Informe o produto").max(120),
  brandModel: z.string().trim().min(2, "Informe marca e modelo").max(120),
  condition: z.enum(["novo", "seminovo", "bom", "regular", "com_defeito"], "Escolha o estado de conservação"),
  description: z.string().trim().max(2000).optional().default(""),
  desiredProduct: z.string().trim().max(160).optional().default(""),
  photoUrls: z.array(webUrl).max(5).default([]),
});

export const settingsSchema = z.object({
  storeName: z.string().trim().min(2).max(60),
  tagline: z.string().trim().max(120).optional().default(""),
  whatsappNumber: optionalPhone,
  whatsappLink: z.union([z.literal(""), webUrl]).optional().transform((v) => v || null),
  instagramHandle: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v ? v.replace(/^@/, "") : null)),
  address: z.string().trim().max(200).optional().default(""),
  addressReference: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().max(80).optional().default(""),
  openingHours: z.string().trim().max(200).optional().default(""),
  contactEmail: z.union([z.literal(""), email]).optional().transform((v) => v || null),
  about: z.string().trim().max(1000).optional().default(""),
  logoUrl: z.union([z.literal(""), webUrl]).optional().transform((v) => v || null),
});

export const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().optional().default(""),
  description: z.string().trim().max(200).optional().default(""),
  icon: z.enum(["phone", "headphones", "speaker", "charger", "watch", "case", "box", "cable", "gamepad", "tablet"]),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export function firstError(err: z.ZodError): string {
  return err.issues[0]?.message ?? "Dados inválidos";
}

export function fieldErrors(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) {
    const k = i.path.join(".") || "_";
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
