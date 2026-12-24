import { describe, expect, it } from "vitest";
import { localDateKey, localDateTimeValue } from "./dates";

describe("datas locais", () => {
  it("usa o horário do aparelho mesmo tarde da noite", () => {
    const late = new Date(2026, 0, 5, 23, 7);
    expect(localDateKey(late)).toBe("2026-01-05");
    expect(localDateTimeValue(late)).toBe("2026-01-05T23:07");
  });
});
