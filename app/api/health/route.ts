import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Rota leve (sem banco) chamada pelo pg_cron a cada 4 minutos para manter o
 * servidor da Netlify "acordado" e evitar a demora da primeira visita.
 */
export function GET() {
  return NextResponse.json({ ok: true, at: new Date().toISOString() }, { headers: { "cache-control": "no-store" } });
}
