import { describe, expect, it } from "vitest";
import * as t from "./treatment";

const at = (day: string, hour = "20:00") => new Date(`${day}T${hour}:00`).getTime();
const dose = (day: string, doseMg = 2.5, site: t.Site | null = null, medication = "Tirzepatida"): t.Dose => ({ takenAt: at(day), medication, doseMg, site });

describe("próxima aplicação", () => {
  const doses = [dose("2026-03-08"), dose("2026-03-01")];
  it("conta da última, mesmo fora de ordem", () => {
    expect(t.nextDose(doses, 7, at("2026-03-12", "08:00"))).toMatchObject({ dueAt: at("2026-03-15"), daysLeft: 3, late: null });
    expect(t.nextDose([], 7, at("2026-03-12"))).toBeNull();
  });
  it("no próprio dia não há atraso, mesmo depois da hora", () => expect(t.nextDose(doses, 7, at("2026-03-15", "23:00"))?.late).toBeNull());
  it("até 96 horas ainda aplica; depois, pula", () => {
    expect(t.nextDose(doses, 7, at("2026-03-19", "20:00"))?.late).toBe("take");
    expect(t.nextDose(doses, 7, at("2026-03-19", "20:01"))).toMatchObject({ late: "skip", resumeAt: at("2026-03-22") });
  });
  it("não aplica a regra a outro remédio nem a outro intervalo", () => {
    expect(t.nextDose([dose("2026-03-01", 1, null, "Semaglutida")], 7, at("2026-03-10"))?.late).toBe("ask");
    expect(t.nextDose(doses, 14, at("2026-03-24"))?.late).toBe("ask");
  });
});

describe("avisos ao registrar", () => {
  const month = [dose("2026-03-01"), dose("2026-03-08"), dose("2026-03-15"), dose("2026-03-22")];
  it("aceita a etapa da bula", () => expect(t.doseNotices(month, dose("2026-03-29", 5))).toEqual([]));
  it("avisa aumento cedo e grande", () => {
    expect(t.doseNotices(month.slice(0, 2), dose("2026-03-15", 5))).toHaveLength(1);
    expect(t.doseNotices(month, dose("2026-03-29", 15))).toHaveLength(1);
    expect(t.doseNotices(month.slice(0, 2), dose("2026-03-15", 17.5))).toHaveLength(3);
  });
  it("avisa menos de 72 horas, também ao lançar uma data antiga", () => {
    expect(t.doseNotices(month, dose("2026-03-24"))).toHaveLength(1);
    expect(t.doseNotices(month, dose("2026-03-06"))).toHaveLength(1);
  });
  it("não opina sobre outros remédios", () => expect(t.doseNotices(month, dose("2026-03-23", 50, null, "Outro"))).toEqual([]));
});

it("agrupa as etapas de dose", () => {
  expect(t.phases([dose("2026-03-15", 5), dose("2026-03-01"), dose("2026-03-08", 2.5, null, "tirzepatida ")]).map(item => [item.doseMg, item.count])).toEqual([[2.5, 2], [5, 1]]);
});

it("sugere o local há mais tempo sem uso, e o braço só para quem já usa", () => {
  expect(t.suggestSite([])).toBe("abdomen_right");
  const four = [dose("2026-03-01", 5, "abdomen_right"), dose("2026-03-08", 5, "abdomen_left"), dose("2026-03-15", 5, "thigh_right"), dose("2026-03-22", 5, "thigh_left")];
  expect(t.suggestSite(four)).toBe("abdomen_right");
  expect(t.suggestSite([...four, dose("2026-03-29", 5, "arm_left")])).toBe("arm_right");
});

it("a curva cai pela metade em 5 dias e soma as aplicações", () => {
  expect(t.remainingMg([dose("2026-03-01", 10)], at("2026-03-06"))).toBeCloseTo(5);
  expect(t.remainingMg([dose("2026-03-01", 10), dose("2026-03-06", 10)], at("2026-03-06"))).toBeCloseTo(15);
  expect(t.levelCurve([dose("2026-03-01", 10, null, "Outro")], at("2026-03-06"))).toEqual([]);
  expect(t.levelCurve([dose("2026-03-01", 10)], at("2026-03-06")).at(-1)).toMatchObject({ future: true });
});

describe("peso", () => {
  const w = (day: string, weightKg: number, extra = {}) => ({ recordedAt: at(day), weightKg, ...extra });
  it("calcula ritmo e previsão", () => {
    const rows = [w("2026-03-15", 98), w("2026-03-01", 100), w("2026-03-08", 99)];
    expect(t.weeklyPace(rows)).toBeCloseTo(-1);
    expect(t.goalDate(rows, 90)).toBeCloseTo(at("2026-03-15") + 56 * t.DAY, -6);
    expect(t.goalDate(rows, 99)).toBeNull();
  });
  it("sem dados suficientes, não inventa", () => {
    expect(t.weeklyPace([])).toBeNull();
    expect(t.weeklyPace([w("2026-03-01", 100), w("2026-03-04", 99)])).toBeNull();
    expect(t.goalDate([w("2026-03-01", 100), w("2026-03-10", 101)], 90)).toBeNull();
  });
  it("não usa peso antigo como ponto de partida", () => {
    expect(t.baseline([w("2026-01-01", 111), w("2026-03-10", 100)], at("2026-03-01"))?.weightKg).toBe(100);
    expect(t.baseline([w("2026-02-20", 111), w("2026-03-10", 100)], at("2026-03-01"))?.weightKg).toBe(111);
  });
  it("separa gordura e massa magra", () => {
    const result = t.composition([w("2026-03-01", 100, { bodyFatPct: 40 }), w("2026-03-05", 99), w("2026-04-01", 90, { fatMassKg: 32 })], at("2026-03-01"))!;
    expect(result).toMatchObject({ lost: 10, fatLost: 8, leanLost: 2, leanShare: 0.2 });
    expect(t.composition([w("2026-03-01", 100, { bodyFatPct: 40 })], at("2026-03-01"))).toBeNull();
  });
});

it("estoque: conta o que resta e avisa validade e geladeira", () => {
  const item: t.StockItem = { id: 1, medication: "Mounjaro", doseMg: 5, volumeMl: null, split: false, quantity: 4, expiresOn: "2026-03-20", outOfFridgeOn: "2026-03-01" };
  const used = (stockId: number | null, day: string, doseMg: number) => ({ stockId, takenAt: at(day), doseMg });
  expect(t.stockLeft(item, [used(1, "2026-03-01", 5), used(2, "2026-03-01", 5), used(null, "2026-03-01", 5)])).toMatchObject({ units: 3, mg: 15 });
  const vial = { ...item, doseMg: 15, volumeMl: 0.5, split: true, quantity: 2 };
  expect(t.stockLeft(vial, [])).toEqual({ units: 2, mg: 30, openedAt: null });
  expect(t.stockLeft(vial, [used(1, "2026-03-08", 5), used(1, "2026-03-01", 5)])).toEqual({ units: 2, mg: 20, openedAt: at("2026-03-01") });
  expect(t.stockLeft(vial, [1, 8, 15].map(day => used(1, `2026-03-${String(day).padStart(2, "0")}`, 5)))).toEqual({ units: 1, mg: 15, openedAt: null });
  expect(t.stockLeft(vial, [1, 8, 15, 22].map(day => used(1, `2026-03-${String(day).padStart(2, "0")}`, 5)))).toEqual({ units: 1, mg: 10, openedAt: at("2026-03-22") });
  expect(t.stockNotices(item, 3, at("2026-03-10"))).toEqual(["Vence em 10 dias.", "Fora da geladeira há 9 dias. A bula permite até 21 dias, abaixo de 30 °C."]);
  expect(t.stockNotices(item, 3, at("2026-03-21"))[0]).toContain("Não use");
  expect(t.stockNotices(item, 0, at("2026-03-21"))).toEqual([]);
});

it("converte mg em unidades da seringa de 100 UI", () => {
  const vial = { doseMg: 15, volumeMl: 0.5 };
  expect([2.5, 5, 7.5, 10, 12.5, 15].map(mg => t.syringe(mg, vial)!.units)).toEqual([8.3, 16.7, 25, 33.3, 41.7, 50]);
  expect(t.syringe(5, vial)).toMatchObject({ marks: [16, 18] });
  expect(t.syringe(5, vial)!.mgPerUnit).toBeCloseTo(0.3);
  expect(t.syringe(15, vial)!.marks).toEqual([50]);
  expect(t.syringe(20, vial)).toBeNull();
  expect(t.syringe(5, { doseMg: 15, volumeMl: null })).toBeNull();
  expect(t.syringe(10, { doseMg: 10, volumeMl: 2 })).toBeNull();
});

it("sinais de alerta", () => {
  const s = (day: string, symptom: t.Symptom, intensity: t.Intensity) => ({ recordedAt: at(day), symptom, intensity });
  const now = at("2026-03-10", "21:00");
  expect(t.warnings([s("2026-03-10", "nausea", 3), s("2026-03-10", "vomiting", 1)], now)).toEqual([]);
  expect(t.warnings([s("2026-03-10", "abdominal_pain", 3)], now)).toHaveLength(1);
  expect(t.warnings([s("2026-03-09", "vomiting", 1), s("2026-03-10", "diarrhea", 1)], now)).toHaveLength(1);
  expect(t.warnings([s("2026-03-01", "abdominal_pain", 3)], now)).toEqual([]);
});

it("exames antes e depois do início", () => {
  const p = (collectedOn: string) => ({ collectedOn });
  expect(t.beforeAfter([p("2026-05-01"), p("2025-01-01"), p("2026-03-01")], "2026-03-01")).toEqual({ before: p("2026-03-01"), after: p("2026-05-01") });
  expect(t.beforeAfter([p("2025-01-01")], "2026-03-01").after).toBeNull();
});
