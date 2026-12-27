import type { DoseLog, HealthItem, Measurement, Profile, SymptomLog, TreatmentPlan } from "@/lib/types";
import { ageOn, categories, formatDay, formatValue, status } from "@shared/health";
import { localDateKey } from "@shared/dates";
import { baseline, composition, intensities, phases, sites, symptoms, symptomSummary } from "@shared/treatment";
import { refText, type HealthData } from "./shared";

type Treatment = { plan: TreatmentPlan | null; doses: DoseLog[]; symptoms: SymptomLog[]; weights: Measurement[] };
const day = (at: number) => new Date(at).toLocaleDateString("pt-BR");
const kg = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Tratamento({ plan, doses, symptoms: logs, weights }: Treatment) {
  if (!doses.length) return null;
  const steps = phases(doses), start = steps[0].from, last = doses[0], weighed = weights.filter(item => item.weightKg !== null);
  const from = baseline(weighed, start), to = weighed[0], body = composition(weights, start), felt = symptomSummary(logs.filter(item => item.recordedAt >= start));
  return <section className="mb-3"><h2 className="border-b border-black/40 text-sm font-bold">Tratamento com aplicação</h2>
    <p><strong>{last.medication}</strong>, a cada {plan?.intervalDays ?? 7} dias, desde {day(start)}. {doses.length} {doses.length === 1 ? "aplicação registrada" : "aplicações registradas"}. Última: {formatValue(last.doseMg)} mg em {day(last.takenAt)}{last.site && `, ${sites[last.site].toLowerCase()}`}.</p>
    <p><strong>Doses:</strong> {steps.map(step => `${formatValue(step.doseMg)} mg de ${step.medication} de ${day(step.from)} a ${day(step.to)} (${step.count}x)`).join("; ")}.</p>
    {from && to && to.recordedAt > from.recordedAt && <p><strong>Peso:</strong> de {kg(from.weightKg!)} kg em {day(from.recordedAt)} para {kg(to.weightKg!)} kg em {day(to.recordedAt)}.{body && ` Pela balança, entre ${day(body.from.recordedAt)} e ${day(body.to.recordedAt)}, a gordura foi de ${kg(body.from.fat)} para ${kg(body.to.fat)} kg e a massa magra de ${kg(body.from.lean)} para ${kg(body.to.lean)} kg.`}</p>}
    <p><strong>Sintomas desde o início:</strong> {felt.length ? felt.map(item => `${symptoms[item.symptom]} (${item.count}x, mais forte: ${intensities[item.worst].toLowerCase()}, última em ${day(item.last)})`).join("; ") : "nenhum registrado"}.</p>
    {plan?.notes && <p><strong>Orientações anotadas:</strong> {plan.notes}</p>}
  </section>;
}

/** Folha para levar à consulta. Fica fora da tela e só aparece na impressão ou no PDF. */
export default function Impressao({ data, profile, weight, treatment }: { data: HealthData; profile: Profile; weight: Measurement | undefined; treatment: Treatment }) {
  const today = localDateKey();
  const of = (kind: HealthItem["kind"]) => data.items.filter(item => item.kind === kind && !item.done);
  const block = (title: string, kind: HealthItem["kind"], empty: string) => <section className="mb-3 break-inside-avoid"><h2 className="border-b border-black/40 text-sm font-bold">{title}</h2>{of(kind).length ? <ul className="list-disc pl-5">{of(kind).map(item => <li key={item.id}><strong>{item.title}</strong>{item.since && ` (${kind === "surgery" ? "" : "desde "}${item.since})`}{item.detail && `: ${item.detail}`}</li>)}</ul> : <p>{empty}</p>}</section>;
  const label = { low: "abaixo", high: "acima", normal: "na faixa", unknown: "" };
  return <div className="hidden bg-white text-[11px] leading-snug text-black print:block">
    <h1 className="text-xl font-bold">Resumo de saúde</h1>
    <p className="mb-3">{profile.name}{profile.birthDate && ` · nascimento ${formatDay(profile.birthDate)} (${ageOn(profile.birthDate, today)} anos)`}{profile.heightCm && ` · ${formatValue(profile.heightCm)} cm`}{weight?.weightKg && ` · ${formatValue(weight.weightKg)} kg em ${new Date(weight.recordedAt).toLocaleDateString("pt-BR")}`} · gerado em {formatDay(today)}</p>
    {block("Condições", "condition", "Nenhuma registrada.")}{block("Medicamentos em uso", "medication", "Nenhum registrado.")}<Tratamento {...treatment} />{block("Alergias", "allergy", "Nenhuma registrada.")}{block("Cirurgias", "surgery", "Nenhuma registrada.")}{block("Histórico da família", "family", "Nada registrado.")}{block("Pontos para conversar", "alert", "Nenhum.")}
    <h2 className="mt-4 border-b border-black/40 text-sm font-bold">Últimos resultados de exames</h2>
    <table className="w-full text-left"><thead><tr><th>Exame</th><th>Resultado</th><th>Referência</th><th>Situação</th><th>Data</th><th>Anterior</th></tr></thead><tbody>{data.series.map(({ marker, latest, previous }) => <tr key={marker.key} className="break-inside-avoid border-b border-black/15"><td>{marker.label}{latest.calculated && " (calculado)"}</td><td className="font-bold">{formatValue(latest.value)} {latest.unit}</td><td>{refText(latest.refLow, latest.refHigh)}</td><td>{label[status(latest)]}</td><td>{formatDay(latest.collectedOn)}</td><td>{previous && `${formatValue(previous.value)} (${formatDay(previous.collectedOn, "month")})`}</td></tr>)}</tbody></table>
    <h2 className="mt-4 border-b border-black/40 text-sm font-bold">Registros mais importantes</h2>
    <ul>{data.events.filter(item => item.highlight).map(item => <li key={item.id} className="mt-1 break-inside-avoid"><strong>{formatDay(item.eventDate, item.datePrecision)} · {categories[item.category]} · {item.title}</strong>{item.summary && <span className="block">{item.summary}</span>}</li>)}</ul>
    <p className="mt-4">Dados informados pela própria pessoa no fyt. Confira nos laudos originais.</p>
  </div>;
}
