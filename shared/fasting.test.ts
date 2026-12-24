import { describe, expect, it } from "vitest";
import { evaluateFastingSafety, formatFastingTime } from "./fasting";

describe("evaluateFastingSafety", () => {
  it("permite 14:10 após revisão de medicação", () => {
    const result = evaluateFastingSafety({ protocol: "14_10", plannedHours: 14, hasDiabetes: true, hasHypertension: true, professionalClearance: false, medicationReviewed: true, preGlucoseMgDl: 115, hasSymptoms: false, intenseTrainingPlanned: false });
    expect(result.allowed).toBe(true);
  });
  it("bloqueia protocolo maior sem liberação no diabetes", () => {
    const result = evaluateFastingSafety({ protocol: "16_8", plannedHours: 16, hasDiabetes: true, hasHypertension: true, professionalClearance: false, medicationReviewed: true, preGlucoseMgDl: 115, hasSymptoms: false, intenseTrainingPlanned: false });
    expect(result.allowed).toBe(false);
  });
  it("bloqueia glicemia baixa", () => {
    const result = evaluateFastingSafety({ protocol: "14_10", plannedHours: 14, hasDiabetes: true, hasHypertension: false, professionalClearance: true, medicationReviewed: true, preGlucoseMgDl: 68, hasSymptoms: false, intenseTrainingPlanned: false });
    expect(result.allowed).toBe(false);
  });
  it("formata duração sem números negativos", () => {
    expect(formatFastingTime(3_661_000)).toBe("01:01:01");
    expect(formatFastingTime(-1)).toBe("00:00:00");
  });
});

