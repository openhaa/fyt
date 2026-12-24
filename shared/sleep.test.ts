import { describe, expect, it } from "vitest";
import { formatHours, sleepByDay } from "./sleep";

const part = (id: number, sleepDate: string, startedAt: number, minutes: Partial<Record<"deepMinutes" | "coreMinutes" | "remMinutes" | "unspecifiedMinutes", number>>) =>
  ({ id, sleepDate, startedAt, endedAt: startedAt + 1, deepMinutes: 0, coreMinutes: 0, remMinutes: 0, unspecifiedMinutes: 0, ...minutes });

describe("sono", () => {
  it("soma os trechos do mesmo dia, em ordem", () => {
    const days = sleepByDay([part(3, "2026-01-03", 30, { coreMinutes: 60 }), part(2, "2026-01-01", 20, { unspecifiedMinutes: 60 }), part(1, "2026-01-01", 10, { deepMinutes: 30, remMinutes: 30 })]);
    expect(days.map(day => [day.date, day.hours, day.parts.map(item => item.id)])).toEqual([["2026-01-01", 2, [1, 2]], ["2026-01-03", 1, [3]]]);
  });
  it("mostra horas e minutos", () => {
    expect([formatHours(1.999), formatHours(4.5), formatHours(0.5)]).toEqual(["2h00", "4h30", "30 min"]);
  });
});
