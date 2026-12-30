import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { axis, tooltipStyle } from "@/lib/chart";
import { formatDay, formatValue, groups, niceTicks, rangePosition, status, type Result, type Series } from "@shared/health";
import { FlaskConical, Pencil, Plus, Search } from "lucide-react";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Empty, refText, StatusBadge, type Edit, type HealthData } from "./shared";

const time = (date: string) => new Date(`${date}T12:00:00`).getTime();
const day = (value: number) => new Date(value).toLocaleDateString("pt-BR");

function RangeBar({ result }: { result: Result }) {
  const position = rangePosition(result);
  if (position === null) return null;
  return <div aria-hidden className="relative h-1.5 w-full rounded-full bg-muted"><span className="absolute inset-y-0 left-1/3 w-1/3 rounded-full bg-emerald-400/40" /><span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: `${position}%` }} /></div>;
}

function Evolution({ series, target, data, onEdit }: { series: Series; target: number | null; data: HealthData; onEdit: Edit }) {
  const { marker, points, latest } = series;
  const chart = points.map(item => ({ at: time(item.collectedOn), value: item.value, ref: refText(item.refLow, item.refHigh) }));
  const values = [...points.map(item => item.value), ...[latest.refLow, latest.refHigh, target].filter(item => item !== null)];
  const ticks = niceTicks(values), min = ticks[0], max = ticks[ticks.length - 1];
  const start = data.treatmentStart, dated = start !== null && start >= chart[0].at;
  const hasRef = latest.refLow !== null || latest.refHigh !== null;
  return <Card className="min-w-0 shadow-soft"><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle>{marker.label}</CardTitle><p className="mt-2 max-w-xl text-sm text-muted-foreground">{marker.about}</p></div><div className="sm:text-right"><p className="text-3xl font-extrabold">{formatValue(latest.value)} <span className="text-sm font-medium text-muted-foreground">{latest.unit}</span></p><StatusBadge status={series.status} /></div></div></CardHeader>
    <CardContent><div className="h-72">{points.length > 1 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ top: 16, right: 16, left: -8, bottom: 0 }}>
      <CartesianGrid vertical={false} opacity={0.15} />
      {hasRef && <ReferenceArea y1={latest.refLow ?? min} y2={latest.refHigh ?? max} fill="var(--chart-5)" fillOpacity={0.12} />}
      {target !== null && <ReferenceLine y={target} stroke="var(--highlight)" strokeDasharray="4 4" label={{ value: `meta ${formatValue(target)}`, position: "insideBottomLeft", fill: "var(--highlight)", fontSize: 11 }} />}
      {dated && <ReferenceLine x={start} stroke="var(--muted-foreground)" strokeDasharray="4 4" label={{ value: "início do tratamento", position: "insideTopRight", fill: "var(--muted-foreground)", fontSize: 11 }} />}
      <XAxis dataKey="at" type="number" scale="time" domain={["dataMin", dated ? Math.max(start, chart[chart.length - 1].at) : "dataMax"]} {...axis} tickFormatter={(value: number) => String(new Date(value).getFullYear())} ticks={[...new Map(chart.map(item => [new Date(item.at).getFullYear(), item.at])).values()]} minTickGap={16} />
      <YAxis {...axis} width={52} domain={[min, max]} ticks={ticks} tickFormatter={(value: number) => value.toLocaleString("pt-BR")} />
      <Tooltip {...tooltipStyle} labelFormatter={(value: number) => day(value)} formatter={(value: number, _: string, entry: { payload?: { ref: string } }) => [`${formatValue(value)} ${latest.unit} (referência ${entry.payload?.ref})`, marker.label]} />
      <Line dataKey="value" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--card)", strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
    </LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center"><Empty>Só há um resultado. O gráfico aparece a partir do segundo.</Empty></div>}</div>
      {hasRef && points.length > 1 && <p className="mt-2 text-xs text-muted-foreground">Faixa verde: referência do laudo mais recente ({refText(latest.refLow, latest.refHigh)}).{target !== null && " Linha tracejada: meta da Sociedade Brasileira de Diabetes para a maioria dos adultos. A sua pode ser outra."}</p>}
      <div className="mt-5 overflow-x-auto"><table className="w-full text-sm"><caption className="sr-only">Resultados de {marker.label}</caption><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 font-semibold">Data</th><th className="py-2 font-semibold">Resultado</th><th className="hidden py-2 font-semibold sm:table-cell">Referência</th><th className="py-2 font-semibold">Situação</th><th className="w-10"><span className="sr-only">Editar</span></th></tr></thead>
        <tbody>{[...points].reverse().map(item => { const saved = data.results.find(row => row.marker === item.marker && row.collectedOn === item.collectedOn); return <tr key={item.collectedOn} className="border-b last:border-0"><td className="py-2.5">{formatDay(item.collectedOn)}</td><td className="font-semibold tabular-nums">{item.value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}</td><td className="hidden text-muted-foreground sm:table-cell">{refText(item.refLow, item.refHigh)}</td><td><StatusBadge status={status(item)} /></td><td>{!item.calculated && saved && <Button size="icon" variant="ghost" aria-label={`Editar resultado de ${formatDay(item.collectedOn)}`} onClick={() => onEdit({ type: "result", item: saved })}><Pencil className="h-4 w-4" /></Button>}</td></tr>; })}</tbody></table></div>
      {latest.calculated && <p className="mt-3 text-xs text-muted-foreground">Valor calculado pelo fyt a partir de outros exames da mesma data. Não vem no laudo e não é diagnóstico.</p>}
    </CardContent></Card>;
}

export default function Exames({ data, selected, onSelect, hasDiabetes, onEdit }: { data: HealthData; selected: string | null; onSelect: (key: string) => void; hasDiabetes: boolean; onEdit: Edit }) {
  const [search, setSearch] = useState("");
  const [onlyOut, setOnlyOut] = useState(false);
  if (!data.series.length) return <Card className="border-dashed"><CardContent className="flex min-h-72 flex-col items-center justify-center text-center"><FlaskConical className="mb-4 h-12 w-12 text-highlight" /><h3 className="text-xl font-extrabold">Nenhum resultado ainda</h3><p className="mt-2 max-w-md text-muted-foreground">Copie os valores do laudo. A partir do segundo resultado do mesmo exame, o gráfico aparece.</p><Button className="mt-5" onClick={() => onEdit({ type: "result" })}><Plus className="h-4 w-4" /> Adicionar resultado</Button></CardContent></Card>;
  const current = data.series.find(item => item.marker.key === selected) ?? data.series[0];
  const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const shown = data.series.filter(item => plain(item.marker.label).includes(plain(search)) && (!onlyOut || item.status === "low" || item.status === "high"));
  return <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
    <div className="order-2 space-y-4 lg:order-1"><div data-tour="exames-busca" className="flex gap-2"><div className="relative flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Procurar exame" className="pl-9" value={search} onChange={event => setSearch(event.target.value)} placeholder="Procurar exame" /></div><Button variant={onlyOut ? "default" : "outline"} aria-pressed={onlyOut} onClick={() => setOnlyOut(!onlyOut)}>Fora da faixa</Button></div>
      {shown.length === 0 && <Empty>Nenhum exame com esse filtro.</Empty>}
      {groups.map(group => { const items = shown.filter(item => item.marker.group === group); return items.length > 0 && <section key={group} data-tour="exames-lista"><h3 className="mb-2 text-sm font-bold text-muted-foreground">{group}</h3><div className="overflow-hidden rounded-2xl border bg-card">{items.map(item => <button key={item.marker.key} type="button" aria-pressed={item.marker.key === current.marker.key} onClick={() => { onSelect(item.marker.key); if (window.innerWidth < 1024) document.getElementById("evolucao")?.scrollIntoView({ behavior: "smooth" }); }} className={`block w-full border-b p-3 text-left last:border-0 ${item.marker.key === current.marker.key ? "bg-primary/20" : "hover:bg-muted/50"}`}>
        <span className="flex items-center justify-between gap-2"><span className="min-w-0 text-sm font-semibold">{item.marker.label}</span><StatusBadge status={item.status} /></span>
        <span className="mb-2 mt-1 block text-xs text-muted-foreground"><strong className="text-foreground">{formatValue(item.latest.value)} {item.latest.unit}</strong> · {formatDay(item.latest.collectedOn)} · {item.points.length} {item.points.length === 1 ? "resultado" : "resultados"}</span>
        <RangeBar result={item.latest} /></button>)}</div></section>; })}
    </div>
    <div id="evolucao" data-tour="exames-evolucao" className="order-1 min-w-0 scroll-mt-24 lg:sticky lg:top-24 lg:order-2"><Evolution key={current.marker.key} series={current} target={hasDiabetes && current.marker.key === "hba1c" ? 7 : null} data={data} onEdit={onEdit} /></div>
  </div>;
}
