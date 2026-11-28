// Verifica as variáveis de ambiente e a conexão com o Supabase.
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
const e = process.env;
const checks = [
  ["NEXT_PUBLIC_SITE_URL", !!e.NEXT_PUBLIC_SITE_URL],
  ["NEXT_PUBLIC_SUPABASE_URL", !!e.NEXT_PUBLIC_SUPABASE_URL && !e.NEXT_PUBLIC_SUPABASE_URL.includes("SEU-PROJETO")],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", !!e.NEXT_PUBLIC_SUPABASE_ANON_KEY],
  ["SUPABASE_SERVICE_ROLE_KEY", !!e.SUPABASE_SERVICE_ROLE_KEY],
  ["BREVO_API_KEY", !!e.BREVO_API_KEY],
  ["BREVO_SENDER_EMAIL", !!e.BREVO_SENDER_EMAIL],
  ["NEXT_PUBLIC_VAPID_PUBLIC_KEY", !!e.NEXT_PUBLIC_VAPID_PUBLIC_KEY],
  ["VAPID_PRIVATE_KEY", !!e.VAPID_PRIVATE_KEY],
  ["VAPID_SUBJECT", !!e.VAPID_SUBJECT],
  ["CRON_SECRET (≥16)", (e.CRON_SECRET ?? "").length >= 16],
];
for (const [k, ok] of checks) console.log(`${ok ? "✓" : "✗"} ${k}`);
if (e.NEXT_PUBLIC_SERVICE_ROLE_KEY || Object.keys(e).some((k) => k.startsWith("NEXT_PUBLIC_") && /SECRET|SERVICE|PRIVATE/.test(k))) {
  console.log("⚠ Há uma chave secreta com prefixo NEXT_PUBLIC_ — ela seria exposta no navegador!");
}
if (checks[1][1] && checks[3][1]) {
  const db = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { error, count } = await db.from("categories").select("id", { count: "exact", head: true });
  console.log(error ? `✗ Banco: ${error.message} (as migrações foram aplicadas?)` : `✓ Banco conectado (${count} categorias)`);
  const { data: admin } = await db.from("profiles").select("username").eq("is_primary_admin", true).maybeSingle();
  console.log(admin ? `✓ Administrador principal: @${admin.username}` : "✗ Sem administrador principal (rode npm run setup:admin)");
}
