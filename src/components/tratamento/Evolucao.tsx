import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/saude/shared";
import { axis, tooltipStyle } from "@/lib/chart";
import type { LabResult, Measurement } from "@/lib/types";
import { localDateKey } from "@shared/dates";
import { formatDay, formatValue, markerInfo, niceTicks } from "@shared/health";
import { baseline, beforeAfter, composition, DAY, goalDate, levelCurve, phases, weeklyPace } from "@shared/treatment";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "wouter";
import { dayOf, number, shortDay, type TreatmentData } from "./shared";

const compared = ["hba1c", "glicose", "triglicerides", "ldl", "tgp", "creatinina"];

function Tile({ label, value, helper }: { label: string; value: string; helper: string }) {
  return <div className="rounded-2xl border bg-card p-4"><p className="text-xs font-semibold text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-extrabold">{value}</p><p className="mt-1 text-xs text-muted-foreground">{helper}</p></div>;
}

export default function Evolucao({ data, weights, results, target, now }: { data: TreatmentData; weights: Measurement[]; results: LabResult[]; target: number | null; now: number }) {
  const steps = phases(data.doses);
  if (!steps.length) return <Empty>Registre as aplicações para ver o peso, a curva do remédio e os exames junto com o tratamento.</Empty>;
  const start = steps[0].from, weighed = weights.filter(item => item.weightKg !== null), first = baseline(weighed, start);
  const since = first ? weighed.filter(item => item.recordedAt >= first.recordedAt).sort((a, b) => a.recordedAt - b.recordedAt) : [];
  const latest = since[since.length - 1], pace = weeklyPace(since), goal = goalDate(since, target), body = composition(since, start);
  const chart = since.map(item => ({ at: item.recordedAt, peso: item.weightKg! })), ticks = niceTicks(chart.map(item => item.peso));
  const change = first && latest && latest !== first ? latest.weightKg! - first.weightKg! : null;
  const from = Math.min(start, first?.recordedAt ?? start), curve = levelCurve(data.doses, now);
  const rows = compared.map(key => ({ key, ...beforeAfter(results.filter(item => item.marker === key), localDateKey(new Date(start))) })).filter(item => item.before || item.after);
  const signed = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${number(Math.abs(value), 1)} kg`;
  const time = { dataKey: "at", type: "number" as const, scale: "time" as const, tickFormatter: shortDay, minTickGap: 28, ...axis };
  return <div className="space-y-6">
    <div data-tour="evo-numeros" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Tile label="Desde o início" value={change === null ? "—" : signed(change)} helper={first ? `de ${number(first.weightKg!, 1)} kg em ${dayOf(first.recordedAt)}` : "sem pesagem"} />
      <Tile label="Ritmo recente" value={pace === null ? "—" : `${signed(pace)}/sem`} helper={pace === null ? "precisa de pesagens com 7 dias de distância" : "tendência das últimas 4 semanas"} />
      <Tile label="Previsão da meta" value={goal === null ? "—" : new Date(goal).toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" })} helper={target === null ? "defina o peso-alvo em Metas" : goal === null ? `meta ${number(target, 1)} kg, sem previsão ainda` : `${number(target, 1)} kg, se o ritmo continuar`} />
      <Tile label="Massa magra na perda" value={body?.leanShare == null ? "—" : `${Math.round(body.leanShare * 100)}%`} helper={body ? `gordura ${signed(-body.fatLost)} · magra ${signed(-body.leanLost)}` : "precisa de duas pesagens com gordura"} />
    </div>
    <Card data-tour="evo-peso"><CardHeader><CardTitle>Peso e trocas de dose</CardTitle><p className="text-sm text-muted-foreground">As linhas tracejadas marcam quando cada dose começou.</p></CardHeader><CardContent className="h-80">{chart.length > 1 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ top: 20, right: 28, left: -8, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis {...time} domain={[from, Math.max(now, latest!.recordedAt)]} /><YAxis {...axis} width={48} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={(value: number) => number(value, 1)} />
      {steps.map(step => <ReferenceLine key={step.from} x={step.from} stroke="var(--highlight)" strokeDasharray="4 4" label={{ value: `${number(step.doseMg)} mg`, position: "top", fill: "var(--highlight)", fontSize: 11 }} />)}
      <Tooltip {...tooltipStyle} labelFormatter={(value: number) => dayOf(value)} formatter={(value: number) => [`${number(value, 1)} kg`, "Peso"]} /><Line dataKey="peso" stroke="var(--chart-1)" strokeWidth={3} dot={{ r: 3 }} isAnimationActive={false} /></LineChart></ResponsiveContainer> : <div className="flex h-full items-center"><Empty>O gráfico aparece com duas pesagens desde o início do tratamento. Registre na tela <Link className="font-semibold text-primary" href="/corpo">Corpo</Link>.</Empty></div>}</CardContent></Card>
    {body && body.leanShare !== null && <p className="text-sm text-muted-foreground">A balança estima gordura e massa magra, e o resultado varia com água, horário e refeição. Use a tendência, não uma pesagem isolada.</p>}
    {curve.length > 0 && <Card data-tour="evo-curva"><CardHeader><CardTitle>Remédio no corpo (estimativa)</CardTitle><p className="text-sm text-muted-foreground">Agora: cerca de {number(curve.find(item => item.at === now)?.mg ?? 0, 1)} mg. A cada 5 dias resta metade, segundo a bula. A parte depois de hoje supõe que não haja nova aplicação. É só para entender o tratamento: não use para decidir dose nem dia.</p></CardHeader><CardContent className="h-64"><ResponsiveContainer width="100%" height="100%"><AreaChart data={curve} margin={{ top: 16, right: 16, left: -16, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis {...time} domain={["dataMin", "dataMax"]} /><YAxis {...axis} width={48} tickFormatter={(value: number) => number(value, 1)} /><ReferenceLine x={now} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "hoje", position: "top", fill: "var(--muted-foreground)", fontSize: 11 }} /><Tooltip {...tooltipStyle} labelFormatter={(value: number) => dayOf(value)} formatter={(value: number) => [`${number(value, 1)} mg`, "Estimativa"]} /><Area dataKey="mg" type="linear" stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.2} strokeWidth={2} isAnimationActive={false} /></AreaChart></ResponsiveContainer></CardContent></Card>}
    <Card data-tour="evo-exames"><CardHeader><CardTitle>Exames antes e depois</CardTitle><p className="text-sm text-muted-foreground">Último resultado até {dayOf(start)} e o mais recente depois. O início do tratamento também aparece nos gráficos do <Link className="font-semibold text-primary" href="/saude">Histórico de saúde</Link>.</p></CardHeader><CardContent>{rows.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-semibold">Exame</th><th className="py-2 font-semibold">Antes</th><th className="py-2 font-semibold">Depois</th></tr></thead><tbody>{rows.map(({ key, before, after }) => <tr key={key} className="border-b last:border-0"><td className="py-2.5 pr-2">{markerInfo(key).label}</td>{[before, after].map((item, index) => <td key={index} className="py-2.5 pr-2">{item ? <><strong>{formatValue(item.value)} {item.unit}</strong><span className="block text-xs text-muted-foreground">{formatDay(item.collectedOn)}</span></> : <span className="text-muted-foreground">sem resultado</span>}</td>)}</tr>)}</tbody></table></div> : <Empty>Nenhum exame registrado ainda.</Empty>}</CardContent></Card>
    {latest && now - latest.recordedAt > 14 * DAY && <p className="text-sm text-muted-foreground">A última pesagem é de {dayOf(latest.recordedAt)}. Pesar uma vez por semana deixa o ritmo mais confiável.</p>}
  </div>;
}
