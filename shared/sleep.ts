export type SleepPart = { id: number; sleepDate: string; startedAt: number; endedAt: number; deepMinutes: number; coreMinutes: number; remMinutes: number; unspecifiedMinutes: number };
export type SleepDay<P extends SleepPart = SleepPart> = { date: string; hours: number; deep: number; core: number; rem: number; other: number; parts: P[] };

/** Junta os trechos de cada dia, do mais antigo ao mais novo. Dia sem registro não aparece: falta de dado não é zero. */
export function sleepByDay<P extends SleepPart>(sessions: P[]): SleepDay<P>[] {
  const days = new Map<string, P[]>();
  for (const session of sessions) days.set(session.sleepDate, [...(days.get(session.sleepDate) ?? []), session]);
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, parts]) => {
    const total = (key: "deepMinutes" | "coreMinutes" | "remMinutes" | "unspecifiedMinutes") => parts.reduce((sum, part) => sum + part[key], 0) / 60;
    const deep = total("deepMinutes"), core = total("coreMinutes"), rem = total("remMinutes"), other = total("unspecifiedMinutes");
    return { date, deep, core, rem, other, hours: deep + core + rem + other, parts: [...parts].sort((a, b) => a.startedAt - b.startedAt) };
  });
}

export function formatHours(hours: number) {
  const minutes = Math.round(hours * 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
}
