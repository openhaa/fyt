import { describe, expect, it } from "vitest";
import { ageOn, buildSeries, derive, diabetesFollowUps, egfr, fib4, fileKey, formatDay, formatValue, homaIr, markerInfo, markerKey, niceTicks, parseNumber, rangePosition, status, type Result } from "./health";

const result = (marker: string, collectedOn: string, value: number, refLow: number | null = null, refHigh: number | null = null): Result => ({ marker, collectedOn, value, unit: "", refLow, refHigh });

describe("situação do resultado", () => {
  it("compara com a faixa do próprio laudo, com limites incluídos", () => {
    expect(status({ value: 5, refLow: 5, refHigh: 10 })).toBe("normal");
    expect(status({ value: 4.9, refLow: 5, refHigh: 10 })).toBe("low");
    expect(status({ value: 11, refLow: null, refHigh: 10 })).toBe("high");
    expect(status({ value: 11, refLow: null, refHigh: null })).toBe("unknown");
  });
  it("põe a faixa no terço do meio da barra", () => {
    expect(rangePosition({ value: 75, refLow: 50, refHigh: 100 })).toBeCloseTo(50);
    expect(rangePosition({ value: 9999, refLow: 50, refHigh: 100 })).toBe(98);
    expect(rangePosition({ value: 1, refLow: null, refHigh: null })).toBeNull();
  });
});

describe("índices calculados", () => {
  it("segue as fórmulas publicadas", () => {
    // Com creatinina igual a kappa, sobram 142, a idade e o fator feminino.
    expect(egfr(0.9, 40, "male")).toBeCloseTo(142 * 0.9938 ** 40, 6);
    expect(egfr(1.4, 50, "female")).toBeCloseTo(142 * 2 ** -1.2 * 0.9938 ** 50 * 1.012, 6);
    expect(homaIr(81, 10)).toBe(2);
    expect(fib4(50, 40, 25, 200)).toBe(2);
  });
  it("só calcula com exames da mesma data e dados da pessoa", () => {
    const person = { birthDate: "1980-06-15", sex: "male" };
    expect(derive([result("glicose", "2026-01-01", 81), result("insulina", "2026-01-02", 10)], person)).toEqual([]);
    expect(derive([result("glicose", "2026-01-01", 81), result("insulina", "2026-01-01", 10)], person)[0]).toMatchObject({ marker: "homa_ir", value: 2, calculated: true });
    expect(derive([result("creatinina", "2026-01-01", 1)], { birthDate: null, sex: "male" })).toEqual([]);
    expect(derive([result("creatinina", "2026-01-01", 1)], { birthDate: "1980-06-15", sex: "not_informed" })).toEqual([]);
  });
  it("não calcula FIB-4 antes dos 35 anos", () => {
    const labs = [result("tgo", "2026-01-01", 40), result("tgp", "2026-01-01", 25), result("plaquetas", "2026-01-01", 200)];
    expect(derive(labs, { birthDate: "1995-01-01", sex: "male" })).toEqual([]);
    expect(derive(labs, { birthDate: "1976-01-01", sex: "male" })[0]).toMatchObject({ marker: "fib4", value: 2 });
  });
  it("calcula a idade antes e depois do aniversário", () => {
    expect(ageOn("1980-06-15", "2026-06-14")).toBe(45);
    expect(ageOn("1980-06-15", "2026-06-15")).toBe(46);
  });
});

it("escolhe marcas redondas que cobrem os valores", () => {
  expect(niceTicks([5.1, 13.3])).toEqual([5, 7.5, 10, 12.5, 15]);
  expect(niceTicks([111, 118])).toEqual([110, 112, 114, 116, 118]);
  expect(niceTicks([0, 0])).toEqual([0, 0.25]);
  expect(niceTicks([100, 100])).toEqual([100, 105]);
});

it("agrupa por exame, em ordem de data e de grupo", () => {
  const series = buildSeries([result("tgp", "2026-01-01", 1), result("hba1c", "2026-02-01", 7, null, 5.7), result("hba1c", "2025-02-01", 5), result("Exame raro", "2026-01-01", 3)]);
  expect(series.map(item => item.marker.key)).toEqual(["hba1c", "tgp", "Exame raro"]);
  expect(series[0]).toMatchObject({ status: "high", latest: { value: 7 }, previous: { value: 5 } });
});

it("avisa o que está em dia, vencido ou sem registro", () => {
  const list = diabetesFollowUps([result("hba1c", "2026-01-10", 6), result("ldl", "2026-01-10", 90)], [{ eventDate: "2026-07-01", title: "Exame de FUNDO DE OLHO" }], "2026-08-01");
  expect(list.map(item => item.due)).toEqual([true, false, true, true, false, true]);
  expect(list[2].last).toBeNull();
});

it("reconhece nomes, números e datas em português", () => {
  expect(markerKey("glicose em jejum")).toBe("glicose");
  expect(markerKey("Triglicerides")).toBe("triglicerides");
  expect(markerKey(" Exame raro ")).toBe("Exame raro");
  expect(markerInfo("Exame raro").group).toBe("Outros");
  expect(parseNumber("5,7")).toBe(5.7);
  expect(parseNumber(" ")).toBeNull();
  expect(parseNumber("abc")).toBeNaN();
  expect(formatDay("2026-03-09")).toBe("09/03/2026");
  expect(formatDay("2026-03-01", "month")).toBe("03/2026");
  expect(formatValue(5.25)).toBe("5,25");
  expect(fileKey("20260101-Laudo Médico (1).pdf")).toBe("20260101-Laudo_Medico_1_.pdf");
});
