import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { axis, tooltipStyle } from "@/lib/chart";
import { categories, formatDay, type Category } from "@shared/health";
import { Activity, BriefcaseBusiness, FileCheck2, FlaskConical, HeartPulse, Moon, Pencil, Pill, Scan, ScrollText, Smile, Star, Stethoscope, Syringe } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Documents, Empty, type Edit, type HealthData } from "./shared";

const icons: Record<Category, typeof Pill> = {
  lab: FlaskConical, imaging: Scan, cardio: HeartPulse, sleep: Moon, procedure: Activity, consultation: Stethoscope, prescription: Pill,
  certificate: FileCheck2, occupational: BriefcaseBusiness, dental: Smile, vaccine: Syringe, diagnosis: Star, other: ScrollText,
};

export default function LinhaDoTempo({ data, onEdit }: { data: HealthData; onEdit: Edit }) {
  const [filter, setFilter] = useState<Category | "all" | "highlight">("all");
  if (!data.events.length) return <Empty>Consultas, exames, atestados, vacinas e receitas aparecem aqui em ordem de data. Use “Registro” para adicionar o primeiro.</Empty>;
  const used = (Object.keys(categories) as Category[]).filter(key => data.events.some(item => item.category === key));
  const shown = data.events.filter(item => filter === "all" || (filter === "highlight" ? item.highlight : item.category === filter));
  const years = [...new Set(shown.map(item => item.eventDate.slice(0, 4)))].sort().reverse();
  const allYears = data.events.map(item => Number(item.eventDate.slice(0, 4)));
  const first = Math.min(...allYears), last = Math.max(...allYears);
  const chart = Array.from({ length: last - first + 1 }, (_, index) => ({ year: String(first + index), total: shown.filter(item => item.eventDate.startsWith(String(first + index))).length }));
  const chip = (key: typeof filter, label: string) => <Button key={key} size="sm" variant={filter === key ? "default" : "outline"} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</Button>;
  return <div className="space-y-6">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">{chip("all", "Tudo")}{chip("highlight", "Mais importantes")}{used.map(key => chip(key, categories[key]))}</div>
    {chart.length > 1 && <Card><CardHeader><CardTitle>Registros por ano</CardTitle></CardHeader><CardContent className="h-44"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis dataKey="year" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltipStyle} formatter={(value: number) => [value, "Registros"]} /><Bar dataKey="total" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} /></BarChart></ResponsiveContainer></CardContent></Card>}
    {years.length === 0 && <Empty>Nenhum registro com esse filtro.</Empty>}
    {years.map(year => <section key={year}><h3 className="mb-4 text-2xl font-extrabold text-brand-yellow">{year}</h3><ol className="relative ml-4 space-y-4 border-l border-border pl-7">{shown.filter(item => item.eventDate.startsWith(year)).map(item => {
      const Icon = icons[item.category];
      return <li key={item.id} className="relative"><span className={`absolute -left-[45px] top-3 flex h-8 w-8 items-center justify-center rounded-full border ${item.highlight ? "border-brand-yellow bg-brand-plum text-brand-yellow" : "bg-card text-primary"}`}><Icon aria-hidden className="h-4 w-4" /></span>
        <article className="rounded-2xl border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-muted-foreground">{formatDay(item.eventDate, item.datePrecision)} · {categories[item.category]}</p><h4 className="mt-1 font-bold">{item.title}</h4></div><Button size="icon" variant="ghost" aria-label={`Editar: ${item.title}`} onClick={() => onEdit({ type: "event", item })}><Pencil className="h-4 w-4" /></Button></div>
          {item.summary && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.summary}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{item.daysOff ? <Badge className="bg-brand-yellow text-brand-ink">{item.daysOff} {item.daysOff === 1 ? "dia" : "dias"} de afastamento</Badge> : null}{item.cid && <Badge variant="outline">CID {item.cid}</Badge>}{[item.place, item.professional].filter(Boolean).join(" · ")}</div>
          <Documents names={item.documents} data={data} /></article></li>;
    })}</ol></section>)}
  </div>;
}
