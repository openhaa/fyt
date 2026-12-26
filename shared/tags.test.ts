import { describe, expect, it } from "vitest";
import { addTag, compareTag, guidedMetrics, hasTag, removeTag, tagCounts, type TaggedWorkout } from "./tags";

describe("tags", () => {
  it("limpa espaços e ignora repetição com outra caixa ou sem acento", () => {
    expect(addTag([], "  Check-up   2026 ")).toEqual(["Check-up 2026"]);
    expect(addTag(["Coração"], "coracao")).toEqual(["Coração"]);
    expect(addTag(["Ombro"], "   ")).toEqual(["Ombro"]);
  });
  it("reaproveita a grafia que a pessoa já usa", () => {
    expect(addTag([], "coracao", ["Coração"])).toEqual(["Coração"]);
  });
  it("respeita os limites do banco", () => {
    const full = Array.from({ length: 20 }, (_, index) => `t${index}`);
    expect(addTag(full, "mais uma")).toEqual(full);
    expect(addTag([], "x".repeat(60))[0]).toHaveLength(40);
  });
  it("remove e procura sem depender da grafia", () => {
    expect(removeTag(["Em jejum", "Viagem"], "em jejum")).toEqual(["Viagem"]);
    expect(hasTag(["Coração"], "CORACAO")).toBe(true);
  });
  it("conta registros por tag, das mais usadas para as menos usadas", () => {
    expect(tagCounts([{ tags: ["Ombro", "Coração"] }, { tags: ["ombro"] }, { tags: [] }])).toEqual([{ tag: "Ombro", count: 2 }, { tag: "Coração", count: 1 }]);
  });
});

describe("comparação de treinos", () => {
  const workout = (id: number, tags: string[], metrics: TaggedWorkout["metrics"]): TaggedWorkout => ({ id, source: "recorded", kind: "Corrida", at: id, tags, metrics });
  it("compara as médias com e sem a tag, sem tratar falta de dado como zero", () => {
    const rows = compareTag([workout(1, ["Viagem"], { minutes: 30, calories: 200 }), workout(2, [], { minutes: 40, calories: null }), workout(3, [], { minutes: 50 })], "viagem");
    expect(rows).toEqual([
      { key: "minutes", withTag: 30, without: 45, countWith: 1, countWithout: 2 },
      { key: "calories", withTag: 200, without: null, countWith: 1, countWithout: 0 },
    ]);
  });
  it("calcula carga, esforço e duração só com séries feitas", () => {
    const set = (completed: boolean, weightKg: number | null, completedReps: number | null, rpe: number | null) => ({ completed, weightKg, completedReps, rpe });
    expect(guidedMetrics({ startedAt: 0, finishedAt: 1_800_000, activeCalories: null, averageHeartRate: 120 }, [set(true, 20, 10, 6), set(true, null, 12, 8), set(false, 50, 10, 10)]))
      .toEqual({ minutes: 30, volumeKg: 200, rpe: 7, calories: null, averageHeartRate: 120 });
    expect(guidedMetrics({ startedAt: null, finishedAt: 5, activeCalories: null, averageHeartRate: null }, []))
      .toEqual({ minutes: null, volumeKg: null, rpe: null, calories: null, averageHeartRate: null });
  });
});
