import { describe, expect, it } from "vitest";
import { parseStravaActivitiesCsv } from "./strava";

describe("parseStravaActivitiesCsv", () => {
  it("interpreta atividades exportadas pelo Strava", () => {
    const csv = [
      "Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Calories,Average Heart Rate,Max Heart Rate",
      '"Aug 31, 2026, 7:00:00 AM",Academia,Workout,2700,2.4,310,121,149',
    ].join("\n");
    const parsed = parseStravaActivitiesCsv(csv);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.exerciseMinutes).toBe(45);
    expect(parsed[0]?.activeCalories).toBe(310);
    expect(parsed[0]?.averageHeartRate).toBe(121);
  });

  it("aceita campos entre aspas e nomes em português", () => {
    const csv = 'Data da atividade,Nome da atividade,Tipo de atividade,Tempo decorrido,Distância,Calorias\n"2026-08-30T10:00:00Z","Caminhada, parque",Caminhada,1800,3.2,220';
    const parsed = parseStravaActivitiesCsv(csv);
    expect(parsed[0]?.distanceKm).toBe(3.2);
    expect(parsed[0]?.notes).toContain("Caminhada, parque");
  });
});
