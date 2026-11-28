// Cálculo de recorrência das notificações programadas.
// Executado SOMENTE no servidor (ao salvar e após cada envio). Usa o fuso da loja.

export type ScheduleType = "once" | "daily" | "weekly" | "interval";

export interface ScheduleRule {
  type: ScheduleType;
  /** YYYY-MM-DD (data local da loja) */
  startDate: string;
  /** HH:MM (horário local da loja) */
  sendTime: string;
  /** 0 = domingo … 6 = sábado */
  weekdays?: number[] | null;
  intervalDays?: number | null;
  /** YYYY-MM-DD inclusiva */
  endDate?: string | null;
  timezone?: string;
}

export const STORE_TIMEZONE = "America/Bahia";
const DAY_MS = 86_400_000;

/** Diferença (ms) entre o horário local do fuso e o UTC no instante informado. */
function tzOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** Converte data + hora locais (no fuso informado) para um instante UTC. */
export function zonedToUtc(date: string, time: string, timeZone = STORE_TIMEZONE): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let result = guess - tzOffsetMs(new Date(guess), timeZone);
  // Reajusta caso o deslocamento mude entre o palpite e o resultado (horário de verão)
  const second = guess - tzOffsetMs(new Date(result), timeZone);
  if (second !== result) result = second;
  return new Date(result);
}

/** Data local (YYYY-MM-DD) de um instante no fuso informado. */
export function localDate(instant: Date, timeZone = STORE_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(instant);
}

/** Horário local (HH:MM) de um instante no fuso informado. */
export function localTime(instant: Date, timeZone = STORE_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(instant);
}

function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10);
}
function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / DAY_MS);
}
function weekday(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Próximo envio estritamente depois de `after`, ou null se não houver mais envios.
 */
export function computeNextRun(rule: ScheduleRule, after: Date): Date | null {
  const tz = rule.timezone || STORE_TIMEZONE;
  const time = rule.sendTime.slice(0, 5);
  const end = rule.endDate || null;

  if (rule.type === "once") {
    const at = zonedToUtc(rule.startDate, time, tz);
    return at.getTime() > after.getTime() ? at : null;
  }

  // Primeira data candidata: o maior entre o início e "ontem" (local) de `after`
  const afterLocal = addDays(localDate(after, tz), -1);
  let cursor = dayDiff(rule.startDate, afterLocal) > 0 ? afterLocal : rule.startDate;

  if (rule.type === "interval") {
    const step = Math.max(1, Math.floor(rule.intervalDays ?? 1));
    const offset = dayDiff(rule.startDate, cursor);
    const k = Math.max(0, Math.ceil(offset / step));
    cursor = addDays(rule.startDate, k * step);
    for (let i = 0; i < 4; i++) {
      if (end && dayDiff(cursor, end) < 0) return null;
      const at = zonedToUtc(cursor, time, tz);
      if (at.getTime() > after.getTime()) return at;
      cursor = addDays(cursor, step);
    }
    return null;
  }

  const days = new Set(rule.weekdays ?? []);
  if (rule.type === "weekly" && days.size === 0) return null;

  for (let i = 0; i < 400; i++) {
    if (end && dayDiff(cursor, end) < 0) return null;
    if (rule.type === "daily" || days.has(weekday(cursor))) {
      const at = zonedToUtc(cursor, time, tz);
      if (at.getTime() > after.getTime()) return at;
    }
    cursor = addDays(cursor, 1);
  }
  return null;
}

const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

function joinPt(list: string[]): string {
  if (list.length <= 1) return list.join("");
  return `${list.slice(0, -1).join(", ")} e ${list[list.length - 1]}`;
}
function brDate(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

/** Descrição em português da regra, ex.: "Toda segunda e sexta às 14:00". */
export function describeSchedule(rule: ScheduleRule): string {
  const time = rule.sendTime.slice(0, 5);
  let base: string;
  switch (rule.type) {
    case "once":
      return `Uma vez, em ${brDate(rule.startDate)} às ${time}`;
    case "daily":
      base = `Todos os dias às ${time}`;
      break;
    case "weekly": {
      const days = [...(rule.weekdays ?? [])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
      base = `Toda ${joinPt(days.map((d) => WEEKDAY_NAMES[d]))} às ${time}`;
      break;
    }
    case "interval":
      base = rule.intervalDays === 1 ? `Todos os dias às ${time}` : `A cada ${rule.intervalDays} dias às ${time}`;
      break;
  }
  const range = rule.endDate
    ? ` (de ${brDate(rule.startDate)} até ${brDate(rule.endDate)})`
    : ` (a partir de ${brDate(rule.startDate)})`;
  return base + range;
}

export { WEEKDAY_NAMES };
