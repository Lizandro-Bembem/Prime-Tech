// Cria o ADMINISTRADOR PRINCIPAL (uma única vez), direto pelo backend.
// A senha é digitada aqui, nunca passa pelo navegador e não é salva em arquivo.
// Uso: npm run setup:admin
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const { data: existing } = await db.from("profiles").select("username").eq("is_primary_admin", true).maybeSingle();
if (existing) {
  console.log(`Já existe um administrador principal (@${existing.username}). Nada a fazer.`);
  process.exit(0);
}

// ---------- campos de texto ----------
const rl = createInterface({ input: stdin, output: stdout });
const ask = async (label, envKey, validate) => {
  let v = process.env[envKey]?.trim();
  if (v && (!validate || validate(v))) {
    console.log(`${label}: ${v}`);
    return v;
  }
  for (;;) {
    v = (await rl.question(`${label}: `)).trim();
    if (!validate || validate(v)) return v;
    console.log("  valor inválido, tente novamente");
  }
};

console.log("\n=== Prime Tech — administrador principal ===\n");
const fullName = await ask("Nome completo", "ADMIN_FULL_NAME", (v) => v.length >= 3);
const username = (await ask("Nome de usuário", "ADMIN_USERNAME", (v) => /^[a-zA-Z0-9_.]{3,30}$/.test(v))).toLowerCase();
const email = (await ask("E-mail", "ADMIN_EMAIL", (v) => /^\S+@\S+\.\S+$/.test(v))).toLowerCase();
const phone = (await ask("Telefone com DDD", "ADMIN_PHONE", (v) => /^\d{10,13}$/.test(v.replace(/\D/g, "")))).replace(/\D/g, "");
rl.close();

// ---------- senha: oculta com •, Tab mostra/oculta ----------
function askPassword(label) {
  if (!stdin.isTTY) {
    console.error("\nAbra um terminal interativo (ex.: Terminal do IntelliJ) para digitar a senha.");
    process.exit(1);
  }
  return new Promise((resolve) => {
    let value = "";
    let show = false;
    const render = () =>
      stdout.write(`\r\x1b[2K${label} (Tab = ${show ? "ocultar" : "mostrar"}): ${show ? value : "•".repeat(value.length)}`);
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === "\r" || c === "\n") {
          stdin.off("data", onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write("\n");
          return resolve(value);
        }
        if (c === "\u0003") {
          stdout.write("\nCancelado.\n");
          process.exit(130);
        }
        if (c === "\t") show = !show;
        else if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else if (c >= " ") value += c;
      }
      render();
    };
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
    render();
  });
}

const strong = (v) => v.length >= 8 && v.length <= 72 && /[A-Za-z]/.test(v) && /\d/.test(v);
let password = process.env.ADMIN_PASSWORD || "";
if (!password) {
  console.log("\nSenha: mínimo de 8 caracteres, com letras e números.");
  for (;;) {
    const p1 = await askPassword("Senha");
    if (!strong(p1)) {
      console.log("  senha fraca: use pelo menos 8 caracteres, com letras e números");
      continue;
    }
    const p2 = await askPassword("Confirme a senha");
    if (p1 !== p2) {
      console.log("  as senhas não conferem, tente novamente");
      continue;
    }
    password = p1;
    break;
  }
} else if (!strong(password)) {
  console.error("ADMIN_PASSWORD fraca: use pelo menos 8 caracteres, com letras e números");
  process.exit(1);
}

// ---------- criação ----------
let userId;
const { data: prof } = await db.from("profiles").select("id").eq("email", email).maybeSingle();
if (prof) {
  userId = prof.id;
  const { error } = await db.auth.admin.updateUserById(userId, { password, email_confirm: true });
  if (error) {
    console.error("Erro ao atualizar a conta:", error.message);
    process.exit(1);
  }
  console.log("Conta existente encontrada; senha atualizada.");
} else {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName, phone },
  });
  if (error) {
    console.error("Erro ao criar usuário:", error.message);
    process.exit(1);
  }
  userId = data.user.id;
}

const { error } = await db
  .from("profiles")
  .update({ role: "admin", is_primary_admin: true, username, full_name: fullName, phone })
  .eq("id", userId);
if (error) {
  console.error("Erro ao promover:", error.message);
  process.exit(1);
}
await db.from("admin_audit_log").insert({ actor_id: userId, action: "admin.bootstrap", target_id: userId, details: { username } });
console.log(`\n✓ Administrador principal criado: @${username} (${email}).`);
console.log("  Entre no site em /entrar com o usuário ou o e-mail e a senha que você acabou de definir.\n");
process.exit(0);
