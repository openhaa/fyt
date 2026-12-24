import { describe, expect, it } from "vitest";
import { aggregateAppleHealth } from "./appleHealth";

describe("aggregateAppleHealth", () => {
  it("agrupa somas e médias por dia", () => {
    const result = aggregateAppleHealth([
      { type: "HKQuantityTypeIdentifierStepCount", value: 1000, unit: "count", startDate: "2026-08-31 08:00:00 -0300" },
      { type: "HKQuantityTypeIdentifierStepCount", value: 500, unit: "count", startDate: "2026-08-31 12:00:00 -0300" },
      { type: "HKQuantityTypeIdentifierHeartRate", value: 100, unit: "count/min", startDate: "2026-08-31 08:00:00 -0300" },
      { type: "HKQuantityTypeIdentifierHeartRate", value: 140, unit: "count/min", startDate: "2026-08-31 08:05:00 -0300" },
    ]);
    expect(result[0]?.steps).toBe(1500);
    expect(result[0]?.averageHeartRate).toBe(120);
    expect(result[0]?.maxHeartRate).toBe(140);
  });
});

