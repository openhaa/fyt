import { describe, expect, it } from "vitest";
import { generateWorkout } from "./workout";

const base = {
  durationMinutes: 45,
  location: "full_gym" as const,
  completedWorkoutCount: 0,
  shoulderPainLeft: 2,
  shoulderPainRight: 2,
};

describe("generateWorkout", () => {
  it("respeita aproximadamente o tempo informado e inclui aquecimento e volta à calma", () => {
    const result = generateWorkout(base);
    expect(result.blocked).toBe(false);
    expect(result.exercises[0]?.category).toBe("warmup");
    expect(result.exercises.at(-1)?.category).toBe("cooldown");
    expect(result.estimatedMinutes).toBeLessThanOrEqual(50);
  });

  it("bloqueia treino com hipoglicemia informada", () => {
    const result = generateWorkout({ ...base, preGlucoseMgDl: 62 });
    expect(result.blocked).toBe(true);
    expect(result.warnings.join(" ")).toContain("70 mg/dL");
  });

  it("remove exercícios de demanda moderada quando a dor no ombro aumenta", () => {
    const result = generateWorkout({ ...base, shoulderPainRight: 4 });
    expect(result.exercises.every(item => item.shoulderDemand === "low")).toBe(true);
  });

  it("adapta o treino para casa", () => {
    const result = generateWorkout({ ...base, location: "home" });
    expect(result.exercises.some(item => item.key === "box-squat")).toBe(true);
    expect(result.exercises.every(item => item.locations.includes("home") || item.category === "cooldown")).toBe(true);
  });

  it("substitui máquinas indisponíveis por alternativas compatíveis", () => {
    const result = generateWorkout({ ...base, availableEquipment: ["treadmill", "band", "bench"] });
    expect(result.exercises.some(item => item.key === "leg-press")).toBe(false);
    expect(result.exercises.some(item => item.key === "box-squat")).toBe(true);
    expect(result.exercises.some(item => item.key === "neutral-chest-press")).toBe(false);
  });
});
