"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { useToast } from "@/components/toast";
import { saveNotificationAction } from "@/app/actions/notifications";
import { getBrowserClient } from "@/lib/supabase/client";
import { compressImage, randomName } from "@/lib/image-client";
import { computeNextRun, describeSchedule, localDate, localTime, type ScheduleRule, type ScheduleType, WEEKDAY_NAMES } from "@/lib/schedule";
import { formatDateTime } from "@/lib/format";
import type { NotificationRow, ScheduleRow, Topic } from "@/lib/types";

const TYPES: { v: ScheduleType; l: string; icon: string }[] = [
  { v: "once", l: "Uma vez", icon: "send" },
  { v: "daily", l: "Todos os dias", icon: "refresh" },
  { v: "weekly", l: "Dias da semana", icon: "calendar" },
  { v: "interval", l: "A cada X dias", icon: "history" },
];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const LINKS = [
  { v: "/notificacoes", l: "Página de notificações" },
  { v: "/catalogo", l: "Catálogo" },
  { v: "/permutas", l: "Permutas" },
  { v: "/", l: "Página inicial" },
];

export function NotificationForm({ notification, schedule }: { notification?: NotificationRow | null; schedule?: ScheduleRow | null }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const today = localDate(new Date());

  const [title, setTitle] = useState(notification?.title ?? "");
  const [body, setBody] = useState(notification?.body ?? "");
  const [imageUrl, setImageUrl] = useState(notification?.image_url ?? "");
  const [linkUrl, setLinkUrl] = useState(notification?.link_url ?? "/notificacoes");
  const [topic, setTopic] = useState<Topic>(notification?.topic ?? "promocoes");
  const [type, setType] = useState<ScheduleType>(schedule?.schedule_type ?? "once");
  // Padrão: próxima hora cheia (horário de Salvador); depois das 22h, amanhã às 9h
  const defaults = useMemo(() => {
    const hour = Number(localTime(new Date()).slice(0, 2));
    if (hour >= 22) return { date: localDate(new Date(Date.now() + 86_400_000)), time: "09:00" };
    return { date: today, time: `${String(hour + 1).padStart(2, "0")}:00` };
  }, [today]);
  const [startDate, setStartDate] = useState(schedule?.start_date ?? defaults.date);
  const [sendTime, setSendTime] = useState(schedule?.send_time?.slice(0, 5) ?? defaults.time);
  const [weekdays, setWeekdays] = useState<number[]>(schedule?.weekdays ?? [1, 5]);
  const [intervalDays, setIntervalDays] = useState<number>(schedule?.interval_days ?? 3);
  const [endDate, setEndDate] = useState(schedule?.end_date ?? "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const rule: ScheduleRule = {
    type,
    startDate,
    sendTime,
    weekdays: type === "weekly" ? weekdays : null,
    intervalDays: type === "interval" ? intervalDays : null,
    endDate: type === "once" ? null : endDate || null,
  };
  const preview = useMemo(() => {
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{2}:\d{2}$/.test(sendTime)) return null;
      const next = computeNextRun(rule, new Date());
      const upcoming: Date[] = [];
      let cursor = next;
      while (cursor && upcoming.length < 4) {
        upcoming.push(cursor);
        cursor = type === "once" ? null : computeNextRun(rule, cursor);
      }
      return { text: describeSchedule(rule), upcoming };
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, startDate, sendTime, weekdays.join(","), intervalDays, endDate]);

  const preset = (p: "tomorrow" | "daily13" | "monfri14" | "every3") => {
    const tomorrow = localDate(new Date(Date.now() + 86_400_000));
    if (p === "tomorrow") {
      setType("once");
      setStartDate(tomorrow);
      setSendTime("12:00");
    } else if (p === "daily13") {
      setType("daily");
      setStartDate(today);
      setSendTime("13:00");
    } else if (p === "monfri14") {
      setType("weekly");
      setWeekdays([1, 5]);
      setStartDate(today);
      setSendTime("14:00");
    } else {
      setType("interval");
      setIntervalDays(3);
      setStartDate(today);
      setSendTime("12:00");
    }
  };

  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    const supabase = getBrowserClient();
    if (!supabase) return;
    setUploading(true);
    try {
      const blob = await compressImage(file, 1200, 0.82);
      const path = `${new Date().getFullYear()}/${randomName()}`;
      const { error } = await supabase.storage.from("notification-images").upload(path, blob, { contentType: "image/webp" });
      if (error) throw error;
      setImageUrl(supabase.storage.from("notification-images").getPublicUrl(path).data.publicUrl);
    } catch {
      toast("Falha ao enviar a imagem", "error");
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await saveNotificationAction(notification?.id ?? null, {
        title,
        body,
        imageUrl,
        linkUrl,
        topic,
        scheduleType: type,
        startDate,
        sendTime,
        weekdays,
        intervalDays: String(intervalDays),
        endDate,
      });
      if (!r.ok) {
        setErrors(r.fields ?? {});
        toast(r.error, "error");
        return;
      }
      toast(`Programada! Próximo envio: ${formatDateTime(r.data!.nextRunAt)}`);
      router.push("/admin/notificacoes");
      router.refresh();
    });
  };

  const err = (k: string) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <form onSubmit={onSubmit} className="has-action-bar grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 xl:grid-cols-[minmax(0,1fr)_360px]" noValidate>
      <div className="space-y-6">
        <section className="card space-y-4 p-5 md:p-6">
          <h2 className="font-bold">Conteúdo</h2>
          <div className="field">
            <label className="label" htmlFor="title">
              Título * <span className="float-right font-normal text-subtle">{title.length}/80</span>
            </label>
            <input id="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Promoção especial!" aria-invalid={!!errors.title} />
            {err("title")}
          </div>
          <div className="field">
            <label className="label" htmlFor="body">
              Descrição * <span className="float-right font-normal text-subtle">{body.length}/300</span>
            </label>
            <textarea id="body" className="input" value={body} onChange={(e) => setBody(e.target.value)} maxLength={300} placeholder="Amanhã teremos uma promoção especial em determinados produtos. Não perca!" aria-invalid={!!errors.body} />
            {err("body")}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="field">
              <label className="label" htmlFor="topic">Tipo</label>
              <select id="topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>
                <option value="promocoes">Promoção</option>
                <option value="novidades">Novidade</option>
                <option value="avisos">Aviso da loja</option>
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="link">Ao tocar, abrir</label>
              <select id="link" className="input" value={LINKS.some((l) => l.v === linkUrl) ? linkUrl : "custom"} onChange={(e) => setLinkUrl(e.target.value === "custom" ? "/produto/" : e.target.value)}>
                {LINKS.map((l) => (
                  <option key={l.v} value={l.v}>
                    {l.l}
                  </option>
                ))}
                <option value="custom">Outro endereço da loja…</option>
              </select>
              {!LINKS.some((l) => l.v === linkUrl) && <input className="input mt-2" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="/produto/nome-do-produto" aria-label="Endereço" />}
              {err("linkUrl")}
            </div>
          </div>
          <div className="field">
            <span className="label">Imagem (opcional)</span>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrl ? (
                <div className="relative h-20 w-36 overflow-hidden rounded-xl bg-ink-800">
                  <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => setImageUrl("")} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70" aria-label="Remover imagem">
                    <Icon name="x" size={14} />
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <Icon name="image" size={16} /> {uploading ? "Enviando…" : "Escolher imagem"}
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadImage(e.target.files?.[0])} />
            </div>
            <p className="hint">Exibida em navegadores compatíveis (Android/Chrome) e na página de notificações.</p>
          </div>
        </section>

        <section className="card space-y-5 p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Programação</h2>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className="chip !min-h-8 !text-xs" onClick={() => preset("tomorrow")}>Amanhã às 12h</button>
              <button type="button" className="chip !min-h-8 !text-xs" onClick={() => preset("daily13")}>Todo dia às 13h</button>
              <button type="button" className="chip !min-h-8 !text-xs" onClick={() => preset("monfri14")}>Seg. e sex. às 14h</button>
              <button type="button" className="chip !min-h-8 !text-xs" onClick={() => preset("every3")}>A cada 3 dias às 12h</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4" role="radiogroup" aria-label="Frequência">
            {TYPES.map((t) => (
              <button
                key={t.v}
                type="button"
                role="radio"
                aria-checked={type === t.v}
                onClick={() => setType(t.v)}
                className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-sm font-semibold transition ${type === t.v ? "border-brand-500 bg-brand-500/15 text-white" : "border-white/10 text-muted hover:text-white"}`}
              >
                <Icon name={t.icon} size={20} /> {t.l}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <div className="field">
              <label className="label" htmlFor="startDate">{type === "once" ? "Data do envio" : "Data de início"}</label>
              <input id="startDate" type="date" className="input" value={startDate} min={notification ? undefined : today} onChange={(e) => setStartDate(e.target.value)} aria-invalid={!!errors.startDate} />
              {err("startDate")}
            </div>
            <div className="field">
              <label className="label" htmlFor="sendTime">Horário de envio</label>
              <input id="sendTime" type="time" className="input" value={sendTime} onChange={(e) => setSendTime(e.target.value)} step={300} />
              {err("sendTime")}
            </div>
            {type !== "once" && (
              <div className="field">
                <label className="label" htmlFor="endDate">Encerramento (opcional)</label>
                <input id="endDate" type="date" className="input" value={endDate} min={startDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={!!errors.endDate} />
                {err("endDate")}
              </div>
            )}
          </div>

          {type === "weekly" && (
            <div className="field">
              <span className="label">Dias da semana</span>
              <div className="flex flex-wrap gap-2">
                {WEEK_ORDER.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className="chip capitalize"
                    aria-pressed={weekdays.includes(d)}
                    onClick={() => setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d]))}
                  >
                    {WEEKDAY_NAMES[d].slice(0, 3)}
                  </button>
                ))}
              </div>
              {err("weekdays")}
            </div>
          )}
          {type === "interval" && (
            <div className="field max-w-xs">
              <label className="label" htmlFor="intervalDays">Repetir a cada (dias)</label>
              <input id="intervalDays" type="number" min={1} max={365} className="input" value={intervalDays} onChange={(e) => setIntervalDays(Number(e.target.value))} />
              {err("intervalDays")}
            </div>
          )}
          <p className="hint">Horário de Salvador (America/Bahia). O envio é feito pelo servidor, mesmo com o painel fechado.</p>
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:h-fit">
        <div className="card p-5">
          <p className="eyebrow mb-3">Pré-visualização</p>
          <div className="rounded-2xl bg-white/[0.06] p-3 backdrop-blur">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-950">
                <LogoMark size={28} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex justify-between text-xs text-subtle">
                  <span>Prime Tech</span>
                  <span>agora</span>
                </p>
                <p className="truncate text-sm font-semibold">{title || "Título da notificação"}</p>
                <p className="line-clamp-3 text-sm text-muted">{body || "Descrição da notificação"}</p>
              </div>
            </div>
            {imageUrl && <img src={imageUrl} alt="" className="mt-3 aspect-[2/1] w-full rounded-xl object-cover" />}
          </div>
          <div className="mt-4 space-y-2 text-sm">
            {preview?.upcoming.length ? (
              <>
                <p className="font-semibold">{preview.text}</p>
                <p className="text-subtle">Próximos envios:</p>
                <ul className="space-y-1">
                  {preview.upcoming.map((d) => (
                    <li key={d.toISOString()} className="flex items-center gap-2 text-muted">
                      <Icon name="clock" size={14} className="text-gold-400" /> {formatDateTime(d)}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="text-brand-300">Nenhum envio futuro com essa configuração.</p>
            )}
          </div>
        </div>
        <div className="mobile-action-bar">
          <button className="btn btn-primary w-full" disabled={pending || uploading}>
            <Icon name="calendar" size={18} /> {pending ? "Salvando…" : notification ? "Salvar e reprogramar" : "Programar notificação"}
          </button>
        </div>
      </aside>
    </form>
  );
}
