import { describe, expect, it } from "vitest";
import { computeNextRun, describeSchedule, zonedToUtc, localDate } from "@/lib/schedule";

// America/Bahia = UTC-3 (sem horário de verão)
const at = (iso: string) => new Date(iso);

describe("zonedToUtc", () => {
  it("converte horário de Salvador para UTC", () => {
    expect(zonedToUtc("2026-11-28", "12:00").toISOString()).toBe("2026-11-28T15:00:00.000Z");
  });
  it("respeita horário de verão em fusos que o usam", () => {
    expect(zonedToUtc("2026-07-01", "09:00", "America/New_York").toISOString()).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedToUtc("2026-01-15", "09:00", "America/New_York").toISOString()).toBe("2026-01-15T14:00:00.000Z");
  });
  it("data local considera o fuso", () => {
    expect(localDate(at("2026-11-28T02:00:00Z"))).toBe("2026-11-27");
  });
});

describe("computeNextRun", () => {
  it("única: apenas amanhã às 12h", () => {
    const rule = { type: "once" as const, startDate: "2026-11-28", sendTime: "12:00" };
    expect(computeNextRun(rule, at("2026-11-27T22:00:00Z"))?.toISOString()).toBe("2026-11-28T15:00:00.000Z");
    // depois de enviada, não há próxima
    expect(computeNextRun(rule, at("2026-11-28T15:00:00Z"))).toBeNull();
  });

  it("diária: todos os dias às 13h", () => {
    const rule = { type: "daily" as const, startDate: "2026-11-27", sendTime: "13:00" };
    // agora = 27/11 10:00 local → hoje 13h
    expect(computeNextRun(rule, at("2026-11-27T13:00:00Z"))?.toISOString()).toBe("2026-11-27T16:00:00.000Z");
    // após enviar hoje → amanhã
    expect(computeNextRun(rule, at("2026-11-27T16:00:00Z"))?.toISOString()).toBe("2026-11-28T16:00:00.000Z");
  });

  it("diária com início futuro e data de encerramento", () => {
    const rule = { type: "daily" as const, startDate: "2026-12-01", sendTime: "08:30", endDate: "2026-12-02" };
    const now = at("2026-11-27T12:00:00Z");
    const first = computeNextRun(rule, now)!;
    expect(first.toISOString()).toBe("2026-12-01T11:30:00.000Z");
    const second = computeNextRun(rule, first)!;
    expect(second.toISOString()).toBe("2026-12-02T11:30:00.000Z");
    expect(computeNextRun(rule, second)).toBeNull();
  });

  it("semanal: toda segunda e sexta às 14h", () => {
    const rule = { type: "weekly" as const, startDate: "2026-11-27", sendTime: "14:00", weekdays: [1, 5] };
    // 27/11/2026 é sexta. Às 10h local → hoje 14h
    const a = computeNextRun(rule, at("2026-11-27T13:00:00Z"))!;
    expect(a.toISOString()).toBe("2026-11-27T17:00:00.000Z");
    // depois → segunda 30/11
    const b = computeNextRun(rule, a)!;
    expect(b.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    const c = computeNextRun(rule, b)!;
    expect(c.toISOString()).toBe("2026-12-04T17:00:00.000Z");
  });

  it("intervalo: a cada 3 dias às 12h", () => {
    const rule = { type: "interval" as const, startDate: "2026-11-27", sendTime: "12:00", intervalDays: 3 };
    const a = computeNextRun(rule, at("2026-11-27T10:00:00Z"))!;
    expect(a.toISOString()).toBe("2026-11-27T15:00:00.000Z");
    const b = computeNextRun(rule, a)!;
    expect(b.toISOString()).toBe("2026-11-30T15:00:00.000Z");
    // servidor fora do ar por dias: retoma na próxima data da sequência
    const c = computeNextRun(rule, at("2026-12-04T20:00:00Z"))!;
    expect(c.toISOString()).toBe("2026-12-06T15:00:00.000Z");
  });

  it("intervalo respeita encerramento", () => {
    const rule = { type: "interval" as const, startDate: "2026-11-27", sendTime: "12:00", intervalDays: 3, endDate: "2026-11-29" };
    expect(computeNextRun(rule, at("2026-11-27T16:00:00Z"))).toBeNull();
  });

  it("semanal sem dias não agenda", () => {
    expect(computeNextRun({ type: "weekly", startDate: "2026-11-27", sendTime: "12:00", weekdays: [] }, at("2026-11-27T00:00:00Z"))).toBeNull();
  });
});

describe("describeSchedule", () => {
  it("descreve em português", () => {
    expect(describeSchedule({ type: "daily", startDate: "2026-11-27", sendTime: "13:00" })).toBe(
      "Todos os dias às 13:00 (a partir de 27/11/2026)",
    );
    expect(describeSchedule({ type: "weekly", startDate: "2026-11-27", sendTime: "14:00", weekdays: [5, 1] })).toMatch(
      /^Toda segunda e sexta às 14:00/,
    );
    expect(describeSchedule({ type: "interval", startDate: "2026-11-27", sendTime: "12:00", intervalDays: 3 })).toMatch(
      /^A cada 3 dias às 12:00/,
    );
    expect(describeSchedule({ type: "once", startDate: "2026-11-28", sendTime: "12:00" })).toBe("Uma vez, em 28/11/2026 às 12:00");
  });
});
