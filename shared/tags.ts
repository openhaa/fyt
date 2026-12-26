/** Tags livres dos eventos de saúde e dos treinos. Só agrupam e comparam: nenhum cálculo do app depende delas. */

// Os mesmos limites das colunas `tags` no banco.
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 40;

const same = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clean = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH).trim();

export const hasTag = (tags: string[], tag: string) => tags.some(item => same(item) === same(tag));
export const removeTag = (tags: string[], tag: string) => tags.filter(item => same(item) !== same(tag));

/** `known` são as tags já usadas: "coracao" vira "Coração" quando essa já existe. */
export function addTag(tags: string[], text: string, known: string[] = []) {
  const tag = clean(text);
  if (!tag || hasTag(tags, tag) || tags.length >= MAX_TAGS) return tags;
  return [...tags, known.find(item => same(item) === same(tag)) ?? tag];
}

export function tagCounts(rows: { tags: string[] }[]) {
  const counts = new Map<string, { tag: string; count: number }>();
  for (const tag of rows.flatMap(row => row.tags)) {
    const found = counts.get(same(tag));
    if (found) found.count += 1; else counts.set(same(tag), { tag, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, "pt-BR"));
}

export const workoutTagIdeas = ["Viagem", "Cansado", "Em jejum"];

export const metricKeys = ["minutes", "volumeKg", "distanceKm", "speedKmh", "rpe", "calories", "averageHeartRate"] as const;
export type MetricKey = typeof metricKeys[number];
export type TaggedWorkout = {
  id: number; source: "guided" | "recorded"; kind: string; at: number; tags: string[]; metrics: Partial<Record<MetricKey, number | null>>;
};

const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

type Session = { startedAt: number | null; finishedAt: number | null; activeCalories: number | null; averageHeartRate: number | null };
type Set = { completed: boolean; weightKg: number | null; completedReps: number | null; rpe: number | null };
export function guidedMetrics(session: Session, sets: Set[]): TaggedWorkout["metrics"] {
  const done = sets.filter(item => item.completed);
  return {
    minutes: session.startedAt !== null && session.finishedAt !== null ? (session.finishedAt - session.startedAt) / 60_000 : null,
    volumeKg: done.reduce((sum, item) => sum + (item.weightKg ?? 0) * (item.completedReps ?? 0), 0) || null,
    rpe: average(done.flatMap(item => item.rpe ?? [])),
    calories: session.activeCalories,
    averageHeartRate: session.averageHeartRate,
  };
}

type Recorded = { durationSeconds: number; distanceKm: number | null; activeCalories: number | null; averageHeartRate: number | null };
export function recordedMetrics({ durationSeconds, distanceKm, activeCalories, averageHeartRate }: Recorded): TaggedWorkout["metrics"] {
  return {
    minutes: durationSeconds / 60, distanceKm: distanceKm || null, speedKmh: distanceKm && durationSeconds ? distanceKm / (durationSeconds / 3600) : null,
    calories: activeCalories, averageHeartRate,
  };
}

export type Comparison = { key: MetricKey; withTag: number | null; without: number | null; countWith: number; countWithout: number };
/** Médias dos treinos com e sem a tag. Passe treinos de um tipo só: caminhada e musculação não se comparam. */
export function compareTag(workouts: TaggedWorkout[], tag: string): Comparison[] {
  return metricKeys.flatMap(key => {
    const values = (tagged: boolean) => workouts.filter(item => hasTag(item.tags, tag) === tagged).flatMap(item => item.metrics[key] ?? []);
    const yes = values(true), no = values(false);
    return yes.length || no.length ? [{ key, withTag: average(yes), without: average(no), countWith: yes.length, countWithout: no.length }] : [];
  });
}
