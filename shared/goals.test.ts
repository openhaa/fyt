import { describe, expect, it } from "vitest";
import { recommendGoals } from "./goals";

describe("recommendGoals", () => {
  it("usa início conservador sem histórico suficiente", () => {
    expect(recommendGoals({ recentActivity: [] }).moveCalories).toBe(350);
    expect(recommendGoals({ recentActivity: [] }).steps).toBe(6000);
  });
  it("progride apenas cinco por cento com histórico", () => {
    const recentActivity = Array.from({ length: 7 }, () => ({ activeCalories: 400, exerciseMinutes: 30, standHours: 10, steps: 7000 }));
    const result = recommendGoals({ recentActivity });
    expect(result.moveCalories).toBe(420);
    expect(result.steps).toBe(7250);
    expect(result.exerciseMinutes).toBe(30);
  });
  it("limita recomendações extremas", () => {
    const recentActivity = Array.from({ length: 7 }, () => ({ activeCalories: 2000, exerciseMinutes: 180, standHours: 18, steps: 30000 }));
    const result = recommendGoals({ recentActivity });
    expect(result.moveCalories).toBe(750);
    expect(result.exerciseMinutes).toBe(60);
    expect(result.steps).toBe(10000);
    expect(result.standHours).toBe(12);
  });
});

