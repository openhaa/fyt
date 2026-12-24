export type StravaActivityImport = {
  recordedAt: number;
  steps?: number;
  activeCalories?: number;
  exerciseMinutes?: number;
  distanceKm?: number;
  averageHeartRate?: number;
  maxHeartRate?: number;
  notes: string;
};

function parseCsvLine(line: string) {
  const values: string[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') { value += '"'; index += 1; }
      else quoted = !quoted;
    } else if (char === "," && !quoted) { values.push(value.trim()); value = ""; }
    else value += char;
  }
  values.push(value.trim());
  return values;
}

function numeric(value?: string) {
  if (!value) return undefined;
  const normalized = value.replace(/\s/g, "").replace(/,(?=\d{1,2}$)/, ".").replace(/[^\d.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function parseStravaActivitiesCsv(text: string, limit = 120): StravaActivityImport[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]!).map(header => header.toLowerCase());
  const indexOf = (...names: string[]) => headers.findIndex(header => names.includes(header));
  const dateIndex = indexOf("activity date", "date", "data da atividade", "data");
  const nameIndex = indexOf("activity name", "name", "nome da atividade", "nome");
  const typeIndex = indexOf("activity type", "type", "tipo de atividade", "tipo");
  const elapsedIndex = indexOf("elapsed time", "moving time", "tempo decorrido", "tempo em movimento");
  const distanceIndex = indexOf("distance", "distância");
  const caloriesIndex = indexOf("calories", "calorias");
  const averageHeartRateIndex = indexOf("average heart rate", "frequência cardíaca média");
  const maxHeartRateIndex = indexOf("max heart rate", "frequência cardíaca máxima");
  if (dateIndex < 0) throw new Error("O CSV não contém uma coluna de data reconhecida.");

  return lines.slice(1).map(parseCsvLine).map((columns): StravaActivityImport | null => {
    const recordedAt = Date.parse(columns[dateIndex] ?? "");
    if (!Number.isFinite(recordedAt)) return null;
    const elapsedSeconds = numeric(columns[elapsedIndex]);
    const output: StravaActivityImport = {
      recordedAt,
      notes: `Strava: ${columns[nameIndex] || "Atividade"}${columns[typeIndex] ? ` · ${columns[typeIndex]}` : ""}`,
    };
    const activeCalories = numeric(columns[caloriesIndex]);
    const distanceKm = numeric(columns[distanceIndex]);
    const averageHeartRate = numeric(columns[averageHeartRateIndex]);
    const maxHeartRate = numeric(columns[maxHeartRateIndex]);
    if (activeCalories != null) output.activeCalories = activeCalories;
    if (elapsedSeconds != null) output.exerciseMinutes = Math.round(elapsedSeconds / 60);
    if (distanceKm != null) output.distanceKm = distanceKm;
    if (averageHeartRate != null) output.averageHeartRate = averageHeartRate;
    if (maxHeartRate != null) output.maxHeartRate = maxHeartRate;
    return output;
  }).filter((item): item is StravaActivityImport => item !== null).sort((a, b) => b.recordedAt - a.recordedAt).slice(0, limit);
}
