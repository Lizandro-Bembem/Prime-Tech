/* eslint-disable @next/next/no-img-element */
import { AdminHeader } from "@/components/admin/ui";
import { TradeActions } from "@/components/admin/trade-actions";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatPhone } from "@/lib/format";
import { CONDITION_LABEL } from "@/lib/whatsapp";

export const metadata = { title: "Permutas" };

interface Trade {
  id: string;
  name: string;
  phone: string | null;
  product: string;
  brand_model: string;
  condition: string;
  description: string | null;
  desired_product: string | null;
  photo_urls: string[];
  status: string;
  created_at: string;
}

export default async function AdminTrades() {
  const supabase = await createClient();
  const { data } = await supabase.from("trade_requests").select("*").order("created_at", { ascending: false }).limit(200);
  const trades = (data as Trade[]) ?? [];
  return (
    <>
      <AdminHeader title="Permutas" subtitle="Propostas enviadas pelos clientes (também chegam pelo WhatsApp)." />
      {trades.length ? (
        <ul className="space-y-3">
          {trades.map((t) => (
            <li key={t.id} className="card p-4 md:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-subtle">{formatDateTime(t.created_at)}</p>
                  <h3 className="mt-1 font-bold">
                    {t.brand_model} <span className="font-normal text-muted">— {t.product}</span>
                  </h3>
                  <p className="text-sm text-muted">
                    {t.name}
                    {t.phone && ` · ${formatPhone(t.phone)}`} · {CONDITION_LABEL[t.condition] ?? t.condition}
                  </p>
                  {t.desired_product && <p className="mt-1 text-sm">Interesse: {t.desired_product}</p>}
                  {t.description && <p className="mt-2 whitespace-pre-line text-sm text-muted">{t.description}</p>}
                </div>
                <TradeActions id={t.id} status={t.status} phone={t.phone} />
              </div>
              {t.photo_urls.length > 0 && (
                <div className="mt-3 flex gap-2 overflow-x-auto">
                  {t.photo_urls.map((u) => (
                    <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                      <img src={u} alt="Foto da permuta" className="h-full w-full object-cover" loading="lazy" />
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="card p-10 text-center">
          <Icon name="swap" size={40} className="mx-auto text-subtle" />
          <p className="mt-3 font-semibold">Nenhuma proposta de permuta ainda</p>
        </div>
      )}
    </>
  );
}
