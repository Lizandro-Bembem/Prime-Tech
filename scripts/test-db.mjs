// Testes de banco: sobe um PostgreSQL local descartável, aplica a emulação do
// Supabase + migrações e verifica RLS, gatilhos de segurança e funções.
// Uso: npm run test:db   (requer PostgreSQL instalado; PG_BIN pode apontar para a pasta bin)
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const root = path.resolve(import.meta.dirname, "..");
const PG_BIN = process.env.PG_BIN ?? "C:/Program Files/PostgreSQL/17/bin";
const bin = (n) => path.join(PG_BIN, process.platform === "win32" ? `${n}.exe` : n);
const DATA = path.join(root, ".tmp-pg");
const PORT = 54329;

function startCluster() {
  if (existsSync(DATA)) {
    spawnSync(bin("pg_ctl"), ["-D", DATA, "stop", "-m", "immediate"], { stdio: "ignore" });
    rmSync(DATA, { recursive: true, force: true });
  }
  execFileSync(bin("initdb"), ["-D", DATA, "-U", "postgres", "--auth=trust", "-E", "UTF8", "--locale=C"], { stdio: "ignore" });
  execFileSync(bin("pg_ctl"), ["-D", DATA, "-o", `-p ${PORT}`, "-l", path.join(DATA, "log.txt"), "-w", "start"], { stdio: "ignore" });
}
function stopCluster() {
  spawnSync(bin("pg_ctl"), ["-D", DATA, "stop", "-m", "fast"], { stdio: "ignore" });
  rmSync(DATA, { recursive: true, force: true });
}

let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push(name);
    console.log(`  ✗ ${name}\n      ${e.message}`);
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }

startCluster();
const client = new pg.Client({ host: "127.0.0.1", port: PORT, user: "postgres", database: "postgres" });
await client.connect();

try {
  await client.query(readFileSync(path.join(root, "tests/db/supabase-shim.sql"), "utf8"));
  const migDir = path.join(root, "supabase/migrations");
  for (const f of readdirSync(migDir).sort()) {
    if (f.includes("scheduler")) continue; // pg_cron/pg_net só existem no Supabase
    await client.query(readFileSync(path.join(migDir, f), "utf8"));
    console.log(`migração aplicada: ${f}`);
  }

  // Executa fn como um papel/usuário dentro de uma transação revertida
  async function as(role, uid, sql, params = []) {
    await client.query("begin");
    try {
      await client.query(`set local role ${role}`);
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [uid ?? ""]);
      const r = await client.query(sql, params);
      await client.query("commit");
      return r;
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
  }
  async function expectError(p, re) {
    try { await p; } catch (e) { if (re && !re.test(e.message)) throw new Error(`erro inesperado: ${e.message}`); return; }
    throw new Error("era esperado um erro");
  }

  // ---------- usuários ----------
  const mk = async (email, meta) =>
    (await client.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id", [email, meta])).rows[0].id;
  const adminId = await mk("dono@loja.test", { username: "dono", full_name: "Dono da Loja", phone: "(71) 99999-0000" });
  const custA = await mk("a@cliente.test", { username: "cliente_a", phone: "71988887777" });
  const custB = await mk("b@cliente.test", { username: "CLIENTE_A" }); // nome em uso → gerado
  await client.query("update public.profiles set role='admin', is_primary_admin=true where id=$1", [adminId]);

  console.log("\nPerfis");
  await test("trigger cria perfil com username, telefone normalizado e preferências", async () => {
    const r = await client.query("select username, phone, full_name from public.profiles where id=$1", [adminId]);
    assert(r.rows[0].username === "dono" && r.rows[0].phone === "71999990000", JSON.stringify(r.rows[0]));
    const p = await client.query("select push_enabled from public.notification_preferences where user_id=$1", [adminId]);
    assert(p.rows[0]?.push_enabled === true, "preferências não criadas");
  });
  await test("username duplicado recebe um nome alternativo único", async () => {
    const r = await client.query("select username from public.profiles where id=$1", [custB]);
    assert(/^cliente_[0-9a-f]{6}$/.test(r.rows[0].username), r.rows[0].username);
  });
  await test("cliente não consegue se promover a administrador", () =>
    expectError(as("authenticated", custA, "update public.profiles set role='admin' where id=$1", [custA])));
  await test("cliente pode editar o próprio nome", async () => {
    const r = await as("authenticated", custA, "update public.profiles set full_name='Ana' where id=$1", [custA]);
    assert(r.rowCount === 1, "rowCount " + r.rowCount);
  });
  await test("cliente não altera o perfil de outra pessoa", async () => {
    const r = await as("authenticated", custA, "update public.profiles set full_name='x' where id=$1", [custB]);
    assert(r.rowCount === 0, "alterou perfil alheio");
  });
  await test("cliente só enxerga o próprio perfil", async () => {
    const r = await as("authenticated", custA, "select id from public.profiles");
    assert(r.rows.length === 1 && r.rows[0].id === custA, `viu ${r.rows.length}`);
  });
  await test("administrador enxerga todos os perfis", async () => {
    const r = await as("authenticated", adminId, "select id from public.profiles");
    assert(r.rows.length === 3, `viu ${r.rows.length}`);
  });
  await test("visitante anônimo não lê perfis", async () => {
    const r = await as("anon", null, "select id from public.profiles").catch(() => ({ rows: [] }));
    assert(r.rows.length === 0, "anon leu perfis");
  });

  console.log("\nAdministradores");
  await test("último administrador não pode ser removido", () =>
    expectError(client.query("update public.profiles set role='customer', is_primary_admin=false where id=$1", [adminId]), /administrador/));
  await test("administrador principal não perde o acesso mesmo havendo outros admins", async () => {
    await client.query("update public.profiles set role='admin' where id=$1", [custB]);
    await expectError(client.query("update public.profiles set role='customer', is_primary_admin=false where id=$1", [adminId]), /principal/);
  });
  await test("admin secundário pode ser rebaixado a cliente (sem excluir a conta)", async () => {
    await client.query("update public.profiles set role='customer' where id=$1", [custB]);
    const r = await client.query("select role from public.profiles where id=$1", [custB]);
    assert(r.rows[0].role === "customer", r.rows[0].role);
  });
  await test("não existe mais de um administrador principal", () =>
    expectError(client.query("update public.profiles set role='admin', is_primary_admin=true where id=$1", [custB]), /unique|duplicate/i));
  await test("excluir a conta do último admin é bloqueado", () =>
    expectError(client.query("delete from auth.users where id=$1", [adminId]), /administrador/));

  console.log("\nCatálogo");
  const cat = (await client.query("select id from public.categories where slug='fones-de-ouvido'")).rows[0].id;
  await test("cliente não cadastra produtos", () =>
    expectError(as("authenticated", custA, "insert into public.products (slug,name,price) values ('x-1','Teste',10)")));
  await test("administrador cadastra produtos", async () => {
    await as("authenticated", adminId,
      `insert into public.products (slug,name,brand,price,category_id,active) values
       ('fone-bluetooth-teste','Fone Bluetooth Teste','Marca X',99.9,$1,true),
       ('produto-oculto','Produto Oculto','Marca Y',50,$1,false)`, [cat]);
  });
  await test("visitante vê só produtos ativos", async () => {
    const r = await as("anon", null, "select slug from public.products");
    assert(r.rows.length === 1 && r.rows[0].slug === "fone-bluetooth-teste", JSON.stringify(r.rows));
  });
  await test("admin vê produtos inativos", async () => {
    const r = await as("authenticated", adminId, "select slug from public.products");
    assert(r.rows.length === 2, `viu ${r.rows.length}`);
  });
  await test("busca ignora acentos e encontra por categoria", async () => {
    const a = await as("anon", null, "select slug from public.search_products('fône', null, false)");
    const b = await as("anon", null, "select slug from public.search_products('ouvido', null, false)");
    const c = await as("anon", null, "select slug from public.search_products(null, 'celulares', false)");
    assert(a.rows.length === 1 && b.rows.length === 1 && c.rows.length === 0, "resultado inesperado");
  });
  await test("busca respeita RLS (produto inativo não aparece para visitante)", async () => {
    const r = await as("anon", null, "select slug from public.search_products('oculto', null, false)");
    assert(r.rows.length === 0, "vazou produto inativo");
  });
  await test("cliente não altera configurações da loja", async () => {
    const r = await as("authenticated", custA, "update public.store_settings set store_name='Hack'");
    assert(r.rowCount === 0, "alterou");
  });
  await test("admin altera configurações da loja", async () => {
    const r = await as("authenticated", adminId, "update public.store_settings set whatsapp_number='71999990000'");
    assert(r.rowCount === 1, "não alterou");
  });

  console.log("\nCarrinho");
  const prod = (await client.query("select id from public.products where slug='fone-bluetooth-teste'")).rows[0].id;
  await test("cliente adiciona ao próprio carrinho", () =>
    as("authenticated", custA, "insert into public.cart_items (user_id,product_id,quantity) values ($1,$2,2)", [custA, prod]));
  await test("cliente não insere no carrinho de outra pessoa", () =>
    expectError(as("authenticated", custA, "insert into public.cart_items (user_id,product_id,quantity) values ($1,$2,1)", [custB, prod])));
  await test("carrinho de outro usuário é invisível", async () => {
    const r = await as("authenticated", custB, "select * from public.cart_items");
    assert(r.rows.length === 0, "viu carrinho alheio");
  });
  await test("quantidade inválida é rejeitada", () =>
    expectError(as("authenticated", custA, "update public.cart_items set quantity=0 where user_id=$1", [custA])));

  console.log("\nNotificações");
  const notif = (await client.query(
    "insert into public.notifications (title, body, topic) values ('Promoção', 'Amanhã tem promoção', 'promocoes') returning id")).rows[0].id;
  await client.query(
    "insert into public.notification_schedules (notification_id, schedule_type, start_date, send_time, next_run_at) values ($1,'once',current_date,'12:00', now() - interval '1 minute')", [notif]);
  await test("cliente não lê notificações agendadas", async () => {
    const r = await as("authenticated", custA, "select * from public.notifications").catch(() => ({ rows: [] }));
    assert(r.rows.length === 0, "viu");
  });
  await test("admin lê notificações agendadas", async () => {
    const r = await as("authenticated", adminId, "select * from public.notification_schedules");
    assert(r.rows.length === 1, "não viu");
  });
  await test("agenda semanal sem dias é rejeitada", () =>
    expectError(client.query("update public.notification_schedules set schedule_type='weekly', weekdays='{}' where notification_id=$1", [notif])));
  await test("cliente não executa claim_due_notifications", () =>
    expectError(as("authenticated", custA, "select * from public.claim_due_notifications(10)"), /permission/));
  await test("claim reserva a notificação vencida apenas uma vez", async () => {
    const a = await as("service_role", null, "select * from public.claim_due_notifications(10)");
    const b = await as("service_role", null, "select * from public.claim_due_notifications(10)");
    assert(a.rows.length === 1 && b.rows.length === 0, `${a.rows.length}/${b.rows.length}`);
  });
  await test("histórico de envios é público mas só o backend escreve", async () => {
    await client.query("insert into public.notification_dispatches (title, body, topic) values ('Promoção','x','promocoes')");
    const r = await as("anon", null, "select * from public.notification_dispatches");
    assert(r.rows.length === 1, "anon não viu histórico");
    await expectError(as("authenticated", custA, "insert into public.notification_dispatches (title, body, topic) values ('x','x','avisos')"));
  });
  await test("push_targets respeita preferências da conta", async () => {
    await client.query(`insert into public.push_subscriptions (endpoint,p256dh,auth,user_id,topics) values
      ('https://push/anon','k','a',null,'{promocoes}'),
      ('https://push/a','k','a',$1,'{promocoes,avisos}'),
      ('https://push/admin','k','a',$2,'{avisos}')`, [custA, adminId]);
    await client.query("update public.notification_preferences set push_enabled=false where user_id=$1", [custA]);
    const r = await client.query("select endpoint from public.push_targets('promocoes') order by endpoint");
    assert(r.rows.length === 1 && r.rows[0].endpoint === "https://push/anon", JSON.stringify(r.rows));
  });
  await test("cliente não lê inscrições push de outros", async () => {
    const r = await as("authenticated", custB, "select * from public.push_subscriptions");
    assert(r.rows.length === 0, "viu");
  });

  console.log("\nPermutas e auditoria");
  await test("cliente não insere permuta direto no banco (só via backend validado)", () =>
    expectError(as("authenticated", custA, "insert into public.trade_requests (name,product,brand_model,condition) values ('a','b','c','bom')")));
  await test("cliente não lê o log de auditoria", async () => {
    await client.query("insert into public.admin_audit_log (action) values ('teste')");
    const r = await as("authenticated", custA, "select * from public.admin_audit_log");
    assert(r.rows.length === 0, "viu");
  });

  console.log("\nStorage");
  await test("cliente envia foto de permuta para a própria pasta", () =>
    as("authenticated", custA, "insert into storage.objects (bucket_id, name) values ('trade-photos', $1)", [`${custA}/foto.webp`]));
  await test("cliente não envia para a pasta de outro usuário", () =>
    expectError(as("authenticated", custA, "insert into storage.objects (bucket_id, name) values ('trade-photos', $1)", [`${custB}/foto.webp`])));
  await test("cliente não envia imagens de produto", () =>
    expectError(as("authenticated", custA, "insert into storage.objects (bucket_id, name) values ('product-images', 'p/x.webp')")));
  await test("admin envia imagens de produto", () =>
    as("authenticated", adminId, "insert into storage.objects (bucket_id, name) values ('product-images', 'p/x.webp')"));
} finally {
  await client.end();
  stopCluster();
}

console.log(`\n${passed} passaram, ${failures.length} falharam`);
if (failures.length) process.exit(1);
