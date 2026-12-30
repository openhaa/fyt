import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { api } from "@/lib/api";
import type { HealthItem, Measurement, Profile } from "@/lib/types";
import { axis, tooltipStyle } from "@/lib/chart";
import { localDateKey } from "@shared/dates";
import { diabetesFollowUps, formatDay, formatValue, niceTicks } from "@shared/health";
import { AlertTriangle, CalendarCheck, CalendarX, HeartPulse, MessageCircleQuestion, Pencil, Pill, Plus, Scale, ShieldAlert, Users } from "lucide-react";
import { toast } from "sonner";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, StatusBadge, type Edit, type HealthData } from "./shared";

const highlights = ["hba1c", "glicose", "ldl", "hdl", "triglicerides", "etfg", "hemoglobina", "ferritina", "tgp", "vitamina_d"];

function List({ title, icon: Icon, items, empty, onAdd, onEdit }: { title: string; icon: typeof Pill; items: HealthItem[]; empty: string; onAdd: () => void; onEdit: (item: HealthItem) => void }) {
  return <div className="rounded-2xl border p-4"><div className="mb-2 flex items-center justify-between"><h4 className="flex items-center gap-2 text-sm font-bold"><Icon className="h-4 w-4 text-highlight" /> {title}</h4><Button size="icon" variant="ghost" aria-label={`Adicionar: ${title}`} onClick={onAdd}><Plus className="h-4 w-4" /></Button></div>
    {items.length ? <ul className="space-y-1">{items.map(item => <li key={item.id}><button type="button" onClick={() => onEdit(item)} className="w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"><span className="font-semibold">{item.title}</span>{item.since && <span className="text-muted-foreground"> · {item.kind === "surgery" ? "" : "desde "}{item.since}</span>}{item.detail && <span className="block text-xs text-muted-foreground">{item.detail}</span>}</button></li>)}</ul> : <p className="px-2 text-sm text-muted-foreground">{empty}</p>}
  </div>;
}

export default function Resumo({ data, profile, weights, onEdit, onMarker }: { data: HealthData; profile: Profile; weights: Measurement[]; onEdit: Edit; onMarker: (key: string) => void }) {
  const toggle = api.health.items.save.useMutation({ onError: error => toast.error(error.message) });
  const of = (kind: HealthItem["kind"]) => data.items.filter(item => item.kind === kind).sort((a, b) => a.position - b.position || a.id - b.id);
  const list = (kind: HealthItem["kind"], title: string, icon: typeof Pill, empty: string) => <List title={title} icon={icon} items={of(kind).filter(item => !item.done)} empty={empty} onAdd={() => onEdit({ type: "item", kind })} onEdit={item => onEdit({ type: "item", kind, item })} />;
  const alerts = [...of("alert")].sort((a, b) => Number(a.done) - Number(b.done));
  const tiles = highlights.flatMap(key => data.series.find(item => item.marker.key === key) ?? []);
  const followUps = profile.hasDiabetes ? diabetesFollowUps(data.results, data.events, localDateKey()) : [];
  const chart = weights.filter(item => item.weightKg !== null).map(item => ({ at: item.recordedAt, peso: item.weightKg! })).sort((a, b) => a.at - b.at);
  const ticks = niceTicks(chart.map(item => item.peso));
  const lastWeight = chart[chart.length - 1];
  const bmi = lastWeight && profile.heightCm ? lastWeight.peso / (profile.heightCm / 100) ** 2 : null;

  return <div className="space-y-6">
    <Card data-tour="saude-perguntas" className="border-brand-yellow/30"><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle className="flex items-center gap-2"><MessageCircleQuestion className="h-5 w-5 text-highlight" /> Para conversar com o médico</CardTitle><Button size="sm" variant="outline" onClick={() => onEdit({ type: "item", kind: "alert" })}><Plus className="h-4 w-4" /> Adicionar</Button></div><p className="text-sm text-muted-foreground">Pontos do histórico que merecem uma pergunta na próxima consulta. Marque quando resolver.</p></CardHeader>
      <CardContent>{alerts.length ? <ul className="grid gap-2 lg:grid-cols-2">{alerts.map(item => <li key={item.id} className={`flex items-start gap-3 rounded-xl bg-muted/45 p-3 ${item.done ? "opacity-60" : ""}`}>
        <Checkbox className="mt-0.5 size-5" checked={item.done} disabled={toggle.isPending} aria-label={`Resolvido: ${item.title}`} onCheckedChange={checked => toggle.mutate({ profileId: data.profileId, id: item.id, values: { done: checked === true } })} />
        <div className="min-w-0 flex-1"><p className={`text-sm font-semibold ${item.done ? "line-through" : ""}`}>{item.title}</p>{item.detail && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.detail}</p>}</div>
        <Button size="icon" variant="ghost" aria-label={`Editar: ${item.title}`} onClick={() => onEdit({ type: "item", kind: "alert", item })}><Pencil className="h-4 w-4" /></Button></li>)}</ul> : <Empty>Nenhum ponto anotado. Use esta lista para não esquecer perguntas na consulta.</Empty>}</CardContent></Card>

    <section data-tour="saude-ultimos"><h3 className="text-xl font-extrabold">Últimos resultados</h3><p className="mb-4 mt-1 text-sm text-muted-foreground">Comparados com a faixa de referência do próprio laudo. Toque para ver a evolução.</p>
      {tiles.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{tiles.map(({ marker, latest, previous, status }) => {
        const delta = previous ? latest.value - previous.value : null;
        return <button key={marker.key} type="button" onClick={() => onMarker(marker.key)} className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 text-left transition hover:border-primary">
          <span className="text-xs font-semibold text-muted-foreground">{marker.label}</span>
          <span className="mt-2 text-2xl font-extrabold">{formatValue(latest.value)} <span className="text-xs font-medium text-muted-foreground">{latest.unit}</span></span>
          <span className="mb-3 mt-1 text-xs text-muted-foreground">{formatDay(latest.collectedOn)}{delta !== null && <span className="block">{delta === 0 ? "igual ao anterior" : `${delta > 0 ? "+" : "−"}${formatValue(Math.abs(delta))} desde ${formatDay(previous!.collectedOn, "month")}`}</span>}</span>
          <span className="mt-auto"><StatusBadge status={status} /></span>
        </button>;
      })}</div> : <Empty>Adicione o primeiro resultado de exame para ver os indicadores aqui.</Empty>}</section>

    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Scale className="h-5 w-5 text-primary" /> Peso</CardTitle><p className="text-sm text-muted-foreground">{lastWeight ? <>Último: <strong className="text-foreground">{formatValue(lastWeight.peso)} kg</strong> em {new Date(lastWeight.at).toLocaleDateString("pt-BR")}{bmi && <> · IMC <strong className="text-foreground">{formatValue(bmi)}</strong></>}</> : "Os pesos registrados na tela Corpo aparecem aqui."}</p></CardHeader><CardContent className="h-56">{chart.length > 1 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis dataKey="at" type="number" scale="time" domain={["dataMin", "dataMax"]} {...axis} tickFormatter={(value: number) => new Date(value).toLocaleDateString("pt-BR", { month: "2-digit", year: "2-digit" })} minTickGap={24} /><YAxis {...axis} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} /><Tooltip {...tooltipStyle} labelFormatter={(value: number) => new Date(value).toLocaleDateString("pt-BR")} formatter={(value: number) => [`${formatValue(value)} kg`, "Peso"]} /><Line dataKey="peso" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} /></LineChart></ResponsiveContainer> : <Empty>Registre ao menos dois pesos para ver a evolução.</Empty>}</CardContent></Card>
      {followUps.length > 0 && <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarCheck className="h-5 w-5 text-primary" /> Exames de acompanhamento do diabetes</CardTitle><p className="text-sm text-muted-foreground">Intervalos do <a className="underline" href="https://www.gov.br/conitec/pt-br/midias/protocolos/PCDTDM2.pdf" target="_blank" rel="noreferrer">protocolo do Ministério da Saúde</a>. Seu médico pode definir outros.</p></CardHeader><CardContent><ul className="divide-y">{followUps.map(item => <li key={item.label} className="flex items-center justify-between gap-3 py-2.5 text-sm"><div><p className="font-semibold">{item.label}</p><p className="text-xs text-muted-foreground">a cada {item.months} meses · {item.last ? `último em ${formatDay(item.last)}` : "nenhum registro"}</p></div><span className={`flex shrink-0 items-center gap-1.5 text-xs font-semibold ${item.due ? "text-highlight" : "text-emerald-700 dark:text-emerald-300"}`}>{item.due ? <CalendarX className="h-4 w-4" /> : <CalendarCheck className="h-4 w-4" />}{!item.last ? "Sem registro" : item.due ? "Vencido" : "Em dia"}</span></li>)}</ul></CardContent></Card>}
    </div>

    <section data-tour="saude-ficha"><h3 className="mb-4 text-xl font-extrabold">Ficha de saúde</h3><div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {list("condition", "Condições e diagnósticos", HeartPulse, "Nenhuma condição registrada.")}
      {list("medication", "Medicamentos em uso", Pill, "Nenhum medicamento registrado.")}
      {list("allergy", "Alergias", ShieldAlert, "Nenhuma alergia registrada. Confirme se você tem alguma.")}
      {list("surgery", "Cirurgias", AlertTriangle, "Nenhuma cirurgia registrada.")}
      {list("family", "Histórico da família", Users, "Nada registrado.")}
    </div></section>
  </div>;
}
