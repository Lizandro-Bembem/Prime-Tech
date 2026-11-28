// Aplica as migrações de supabase/migrations no banco de DATABASE_URL (.env.local).
// Cada arquivo roda numa transação e fica registrado em pt_meta.migrations (não reaplica).
// Uso: node scripts/migrate.mjs [--skip=scheduler]
import { config } from "dotenv";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";

config({ path: ".env.local" });
if (!process.env.DATABASE_URL) {
  console.error("Defina DATABASE_URL no .env.local");
  process.exit(1);
}
const skip = (process.argv.find((a) => a.startsWith("--skip="))?.slice(7) ?? "").split(",").filter(Boolean);
const dir = path.resolve(import.meta.dirname, "../supabase/migrations");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await db.connect();
await db.query("create schema if not exists pt_meta; create table if not exists pt_meta.migrations (name text primary key, applied_at timestamptz not null default now())");
await db.query("revoke all on schema pt_meta from public");

const done = new Set((await db.query("select name from pt_meta.migrations")).rows.map((r) => r.name));
let failed = false;
for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
  if (done.has(file)) {
    console.log(`= ${file} (já aplicada)`);
    continue;
  }
  if (skip.some((s) => file.includes(s))) {
    console.log(`- ${file} (pulada)`);
    continue;
  }
  try {
    await db.query("begin");
    await db.query(readFileSync(path.join(dir, file), "utf8"));
    await db.query("insert into pt_meta.migrations (name) values ($1)", [file]);
    await db.query("commit");
    console.log(`✓ ${file}`);
  } catch (e) {
    await db.query("rollback");
    console.error(`✗ ${file}: ${e.message}`);
    failed = true;
    break;
  }
}
await db.end();
if (failed) process.exit(1);
