/** Regras do tratamento com aplicação em casa. O app lembra o que está na bula e nunca sugere mudar a dose. */

export const HOUR = 3_600_000, DAY = 24 * HOUR;

export const sites = {
  abdomen_right: "Barriga, lado direito", abdomen_left: "Barriga, lado esquerdo", thigh_right: "Coxa direita", thigh_left: "Coxa esquerda",
  arm_right: "Braço direito", arm_left: "Braço esquerdo",
} as const;
export type Site = keyof typeof sites;

export const symptoms = {
  nausea: "Enjoo", vomiting: "Vômito", diarrhea: "Diarreia", constipation: "Intestino preso", reflux: "Refluxo ou azia", abdominal_pain: "Dor na barriga",
  low_appetite: "Pouco apetite", fatigue: "Cansaço", headache: "Dor de cabeça", dizziness: "Tontura", hypoglycemia: "Tremor, suor frio ou fome súbita",
  hair_loss: "Queda de cabelo", injection_site: "Reação no local da aplicação", other: "Outro",
} as const;
export type Symptom = keyof typeof symptoms;
export const intensities = { 1: "Leve", 2: "Moderado", 3: "Forte" } as const;
export type Intensity = keyof typeof intensities;

export type Dose = { takenAt: number; medication: string; doseMg: number; site: Site | null };
export type SymptomEntry = { recordedAt: number; symptom: Symptom; intensity: Intensity };
export type Weighing = { recordedAt: number; weightKg: number | null; bodyFatPct?: number | null; fatMassKg?: number | null; leanMassKg?: number | null };

const byTime = <T extends { takenAt: number }>(doses: T[]) => [...doses].sort((a, b) => a.takenAt - b.takenAt);
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** As regras de atraso, de etapas e a curva abaixo são da bula da tirzepatida. Outros remédios têm regras próprias. */
export const isTirzepatide = (medication: string) => /tirzep|mounjaro|zepbound|lipoless/.test(plain(medication));

/** Dias do calendário entre dois momentos, sem depender da hora. */
export function calendarDays(from: number, to: number) {
  const noon = (value: number) => new Date(value).setHours(12, 0, 0, 0);
  return Math.round((noon(to) - noon(from)) / DAY);
}
const addDays = (at: number, days: number) => { const date = new Date(at); date.setDate(date.getDate() + days); return date.getTime(); };

export type NextDose = { last: Dose; dueAt: number; daysLeft: number; late: null | "take" | "skip" | "ask"; takeUntil: number; resumeAt: number };
/**
 * Próxima aplicação, contada da última. Atraso, conforme a bula da tirzepatida semanal: até 4 dias (96 h) ainda aplica;
 * depois disso, pula e volta ao dia normal. Para outros remédios ou intervalos, o app só avisa do atraso.
 */
export function nextDose(doses: Dose[], intervalDays: number, now: number): NextDose | null {
  const last = byTime(doses).filter(item => item.takenAt <= now).pop();
  if (!last) return null;
  const dueAt = addDays(last.takenAt, intervalDays), takeUntil = dueAt + 96 * HOUR, daysLeft = calendarDays(now, dueAt);
  let resumeAt = dueAt;
  while (resumeAt <= now) resumeAt = addDays(resumeAt, intervalDays);
  const known = intervalDays === 7 && isTirzepatide(last.medication);
  return { last, dueAt, daysLeft, takeUntil, resumeAt, late: daysLeft >= 0 ? null : !known ? "ask" : now <= takeUntil ? "take" : "skip" };
}

/** O que a bula da tirzepatida diz e vale conferir antes de salvar uma aplicação. */
export function doseNotices(doses: Dose[], draft: Pick<Dose, "takenAt" | "medication" | "doseMg">): string[] {
  if (!isTirzepatide(draft.medication)) return [];
  const all = byTime(doses.filter(item => isTirzepatide(item.medication))), notices: string[] = [];
  const near = all.find(item => Math.abs(item.takenAt - draft.takenAt) < 72 * HOUR);
  if (near) notices.push("A bula pede pelo menos 3 dias (72 horas) entre duas aplicações.");
  if (draft.doseMg > 15) notices.push("A dose máxima da bula é 15 mg por semana.");
  const before = all.filter(item => item.takenAt < draft.takenAt), previous = before[before.length - 1];
  if (previous && draft.doseMg > previous.doseMg) {
    let first = previous;
    for (const item of [...before].reverse()) { if (item.doseMg !== previous.doseMg) break; first = item; }
    if (draft.doseMg - previous.doseMg > 2.5) notices.push("A bula aumenta a dose em 2,5 mg por vez.");
    if (calendarDays(first.takenAt, draft.takenAt) < 28) notices.push("A bula pede pelo menos 4 semanas em cada dose antes de aumentar.");
  }
  return notices;
}

export type Phase = { medication: string; doseMg: number; from: number; to: number; count: number };
/** Aplicações seguidas do mesmo remédio e da mesma dose formam uma etapa. */
export function phases(doses: Dose[]): Phase[] {
  const rows: Phase[] = [];
  for (const item of byTime(doses)) {
    const current = rows[rows.length - 1];
    if (current && current.doseMg === item.doseMg && plain(current.medication) === plain(item.medication)) { current.to = item.takenAt; current.count += 1; }
    else rows.push({ medication: item.medication, doseMg: item.doseMg, from: item.takenAt, to: item.takenAt, count: 1 });
  }
  return rows;
}

/** O local há mais tempo sem uso. O braço só entra se a pessoa já o usa, porque costuma exigir ajuda. */
export function suggestSite(doses: Dose[]): Site {
  const used = new Map<Site, number>();
  for (const item of byTime(doses)) if (item.site) used.set(item.site, item.takenAt);
  const options = (Object.keys(sites) as Site[]).filter(key => !key.startsWith("arm") || used.has("arm_left") || used.has("arm_right"));
  return options.reduce((best, key) => (used.get(key) ?? 0) < (used.get(best) ?? 0) ? key : best);
}

/** Meia-vida de cerca de 5 dias, conforme a bula. A subida depois da aplicação não entra na conta. */
export const HALF_LIFE_DAYS = 5;
export const remainingMg = (doses: Dose[], at: number) => doses.filter(item => item.takenAt <= at && isTirzepatide(item.medication))
  .reduce((sum, item) => sum + item.doseMg * 0.5 ** ((at - item.takenAt) / (HALF_LIFE_DAYS * DAY)), 0);
export function levelCurve(doses: Dose[], now: number, weeks = 12) {
  const first = byTime(doses).find(item => isTirzepatide(item.medication));
  if (!first || first.takenAt > now) return [];
  const start = Math.max(first.takenAt, now - weeks * 7 * DAY), points: { at: number; mg: number; future: boolean }[] = [];
  const moments = [...doses.map(item => item.takenAt), now].filter(at => at >= start && at <= now);
  for (let at = start; at <= now + 7 * DAY; at += DAY / 2) moments.push(at);
  for (const at of [...new Set(moments)].sort((a, b) => a - b)) points.push({ at, mg: Math.round(remainingMg(doses, at) * 100) / 100, future: at > now });
  return points;
}

const weighed = (rows: Weighing[]) => rows.filter((item): item is Weighing & { weightKg: number } => item.weightKg !== null).sort((a, b) => a.recordedAt - b.recordedAt);

/** Peso de partida: o último dos 30 dias antes do início ou, sem ele, o primeiro depois. */
export function baseline<T extends { recordedAt: number }>(rows: T[], start: number): T | null {
  const sorted = [...rows].sort((a, b) => a.recordedAt - b.recordedAt), day = new Date(start).setHours(23, 59, 59, 999);
  return sorted.filter(item => item.recordedAt <= day && item.recordedAt >= start - 30 * DAY).pop() ?? sorted.find(item => item.recordedAt > day) ?? null;
}

/** Ritmo em kg por semana nas últimas 4 semanas de pesagens, por reta de tendência. Precisa de 7 dias de distância. */
export function weeklyPace(rows: Weighing[]): number | null {
  const all = weighed(rows), last = all[all.length - 1];
  const recent = all.filter(item => item.recordedAt >= last.recordedAt - 28 * DAY);
  if (recent.length < 2 || last.recordedAt - recent[0].recordedAt < 7 * DAY) return null;
  const x = recent.map(item => (item.recordedAt - recent[0].recordedAt) / (7 * DAY)), y = recent.map(item => item.weightKg);
  const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length;
  return x.reduce((sum, value, i) => sum + (value - mx) * (y[i] - my), 0) / x.reduce((sum, value) => sum + (value - mx) ** 2, 0);
}

/** Data estimada da meta, se o ritmo recente continuar. Sem perda, ou acima de dois anos, não há previsão. */
export function goalDate(rows: Weighing[], target: number | null): number | null {
  const all = weighed(rows), last = all[all.length - 1], pace = weeklyPace(rows);
  if (!last || target === null || pace === null || pace > -0.05 || last.weightKg <= target) return null;
  const weeks = (last.weightKg - target) / -pace;
  return weeks > 104 ? null : last.recordedAt + weeks * 7 * DAY;
}

/** Quanto da perda foi gordura e quanto foi massa magra, entre a primeira e a última pesagem com os dois dados. */
export function composition(rows: Weighing[], start: number) {
  const full = weighed(rows).flatMap(item => {
    const fat = item.fatMassKg ?? (item.bodyFatPct != null ? item.weightKg * item.bodyFatPct / 100 : item.leanMassKg != null ? item.weightKg - item.leanMassKg : null);
    return fat === null ? [] : [{ recordedAt: item.recordedAt, weight: item.weightKg, fat, lean: item.weightKg - fat }];
  });
  const from = baseline(full, start), to = full[full.length - 1];
  if (!from || !to || to.recordedAt <= from.recordedAt) return null;
  const lost = from.weight - to.weight;
  return { from, to, lost, fatLost: from.fat - to.fat, leanLost: from.lean - to.lean, leanShare: lost > 0 ? Math.max(0, Math.min(1, (from.lean - to.lean) / lost)) : null };
}

export type StockItem = { id: number; medication: string; doseMg: number; volumeMl: number | null; split: boolean; quantity: number; expiresOn: string | null; outOfFridgeOn: string | null };
type Used = { stockId: number | null; takenAt: number; doseMg: number };
/**
 * O que resta de um item. Sem divisão, cada aplicação gasta uma unidade. Com divisão, a conta é em mg, e `openedAt` é a
 * primeira aplicação do frasco em uso. O líquido perdido na agulha não entra, então o real pode ser um pouco menor.
 */
export function stockLeft(item: StockItem, doses: Used[]) {
  const used = doses.filter(dose => dose.stockId === item.id).sort((a, b) => a.takenAt - b.takenAt);
  if (!item.split) { const units = Math.max(0, item.quantity - used.length); return { units, mg: units * item.doseMg, openedAt: null }; }
  const spent = used.reduce((sum, dose) => sum + dose.doseMg, 0), mg = Math.max(0, Math.round((item.quantity * item.doseMg - spent) * 100) / 100);
  const opened = Math.floor(spent / item.doseMg + 1e-6), inUse = spent - opened * item.doseMg > 0.001;
  let total = 0, openedAt: number | null = null;
  if (inUse && mg > 0) for (const dose of used) { total += dose.doseMg; if (total > opened * item.doseMg + 0.001) { openedAt = dose.takenAt; break; } }
  return { units: Math.ceil(mg / item.doseMg - 1e-6), mg, openedAt };
}

/** Unidades na seringa de insulina de 100 UI por mL (1 unidade = 0,01 mL), pela concentração do rótulo. É só conversão: a dose vem do médico. */
export function syringe(doseMg: number, vial: { doseMg: number; volumeMl: number | null }) {
  if (!vial.volumeMl || !(doseMg > 0) || doseMg > vial.doseMg + 1e-9) return null;
  const units = Math.round(doseMg / vial.doseMg * vial.volumeMl * 1000) / 10, mgPerUnit = vial.doseMg / vial.volumeMl / 100;
  if (units > 100) return null;
  const low = Math.floor(units / 2 + 1e-9) * 2, exact = Math.abs(units - low) < 0.05;
  return { units, ml: units / 100, mgPerUnit, marks: exact ? [low] : [low, low + 2] };
}
const dayTime = (date: string) => new Date(`${date}T12:00:00`).getTime();
export function stockNotices(item: StockItem, left: number, now: number): string[] {
  if (left === 0) return [];
  const notices: string[] = [];
  if (item.expiresOn) {
    const days = calendarDays(now, dayTime(item.expiresOn));
    if (days < 0) notices.push("Vencido. Não use."); else if (days <= 30) notices.push(days === 0 ? "Vence hoje." : `Vence em ${days} ${days === 1 ? "dia" : "dias"}.`);
  }
  if (item.outOfFridgeOn) {
    const days = calendarDays(dayTime(item.outOfFridgeOn), now), out = `Fora da geladeira há ${days} ${days === 1 ? "dia" : "dias"}.`;
    // O prazo de 21 dias é da bula do Mounjaro. Outros produtos podem não ter prazo nenhum fora da geladeira.
    if (days >= 0) notices.push(plain(item.medication).includes("mounjaro") ? `${out} A bula permite até 21 dias, abaixo de 30 °C.` : `${out} Confira na bula do produto se isso é permitido.`);
  }
  return notices;
}

export type Warning = { title: string; text: string };
/** Sintomas dos últimos 3 dias que a bula manda levar ao médico. */
export function warnings(entries: SymptomEntry[], now: number): Warning[] {
  const recent = entries.filter(item => item.recordedAt <= now && now - item.recordedAt <= 3 * DAY), list: Warning[] = [];
  const strong = (...keys: Symptom[]) => recent.some(item => keys.includes(item.symptom) && item.intensity === 3);
  const days = new Set(recent.filter(item => item.symptom === "vomiting" || item.symptom === "diarrhea").map(item => new Date(item.recordedAt).toDateString())).size;
  if (strong("abdominal_pain")) list.push({ title: "Dor forte na barriga", text: "Se a dor não passa, vai para as costas ou vem com vômito, procure atendimento agora. Pode ser pancreatite. Não faça outra aplicação antes de falar com o médico." });
  if (strong("vomiting", "diarrhea") || days >= 2) list.push({ title: "Vômito ou diarreia que não passa", text: "Pode causar desidratação e prejudicar os rins. Beba líquidos aos poucos e fale com o médico. Se quase não urinar, ficar tonto ou não conseguir beber, procure atendimento." });
  if (strong("hypoglycemia", "dizziness")) list.push({ title: "Possível glicose baixa", text: "Meça a glicose, se puder, e siga a orientação do seu médico para glicose baixa. Se não melhorar logo, ou se houver confusão ou desmaio, procure atendimento." });
  return list;
}

export function symptomSummary(entries: SymptomEntry[]) {
  const rows = new Map<Symptom, { symptom: Symptom; count: number; worst: Intensity; last: number }>();
  for (const item of entries) {
    const row = rows.get(item.symptom);
    if (!row) rows.set(item.symptom, { symptom: item.symptom, count: 1, worst: item.intensity, last: item.recordedAt });
    else { row.count += 1; row.worst = Math.max(row.worst, item.intensity) as Intensity; row.last = Math.max(row.last, item.recordedAt); }
  }
  return [...rows.values()].sort((a, b) => b.count - a.count || b.worst - a.worst);
}

/** Dias desde a aplicação anterior ao sintoma. */
export function daysAfterDose(doses: Dose[], at: number): number | null {
  const last = byTime(doses).filter(item => item.takenAt <= at).pop();
  return last ? calendarDays(last.takenAt, at) : null;
}

/** Último resultado até o início do tratamento e o mais recente depois dele. */
export function beforeAfter<T extends { collectedOn: string }>(points: T[], startDay: string) {
  const sorted = [...points].sort((a, b) => a.collectedOn.localeCompare(b.collectedOn));
  const after = sorted.filter(item => item.collectedOn > startDay);
  return { before: sorted.filter(item => item.collectedOn <= startDay).pop() ?? null, after: after[after.length - 1] ?? null };
}
