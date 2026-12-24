import { describe, expect, it } from "vitest";
import { fromDb, toDb } from "./case";

describe("conversão entre banco e telas", () => {
  it("converte nomes compostos nos dois sentidos", () => {
    const row = { bloodGlucoseMgDl: 90, vo2Max: 30, upperAbdomenCm: 1, shoulderPainLeft: 2, sets: [{ setNumber: 1 }] };
    expect(toDb(row)).toEqual({ blood_glucose_mg_dl: 90, vo2_max: 30, upper_abdomen_cm: 1, shoulder_pain_left: 2, sets: [{ set_number: 1 }] });
    expect(fromDb(toDb(row))).toEqual(row);
  });
  it("não mexe no conteúdo livre do plano e descarta undefined", () => {
    expect(toDb({ plan: { tempoPreparo: "50 min" }, notes: undefined })).toEqual({ plan: { tempoPreparo: "50 min" } });
  });
});
