import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { axis, tooltipStyle } from "@/lib/chart";
import { categories, formatDay, type Category } from "@shared/health";
import { hasTag, tagCounts } from "@shared/tags";
import { Activity, BriefcaseBusiness, FileCheck2, FlaskConical, HeartPulse, Moon, Pencil, Pill, Scan, ScrollText, Smile, Star, Stethoscope, Syringe, Tag } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Documents, Empty, type Edit, type HealthData } from "./shared";

const icons: Record<Category, typeof Pill> = {
  lab: FlaskConical, imaging: Scan, cardio: HeartPulse, sleep: Moon, procedure: Activity, consultation: Stethoscope, prescription: Pill,
  certificate: FileCheck2, occupational: BriefcaseBusiness, dental: Smile, vaccine: Syringe, diagnosis: Star, other: ScrollText,
};

export default function LinhaDoTempo({ data, onEdit }: { data: HealthData; onEdit: Edit }) {
  const [filter, setFilter] = useState<Category | "all" | "highlight">("all");
  const [picked, setPicked] = useState<string | null>(null);
  if (!data.events.length) return <Empty>Consultas, exames, atestados, vacinas e receitas aparecem aqui em ordem de data. Use “Registro” para adicionar o primeiro.</Empty>;
  const used = (Object.keys(categories) as Category[]).filter(key => data.events.some(item => item.category === key));
  const tags = tagCounts(data.events), tag = picked && tags.some(item => item.tag === picked) ? picked : null;
  const shown = data.events.filter(item => (!tag || hasTag(item.tags, tag)) && (filter === "all" || (filter === "highlight" ? item.highlight : item.category === filter)));
  const years = [...new Set(shown.map(item => item.eventDate.slice(0, 4)))].sort().reverse();
  const allYears = data.events.map(item => Number(item.eventDate.slice(0, 4)));
  const first = Math.min(...allYears), last = Math.max(...allYears);
  const chart = Array.from({ length: last - first + 1 }, (_, index) => ({ year: String(first + index), total: shown.filter(item => item.eventDate.startsWith(String(first + index))).length }));
  const chip = (key: typeof filter, label: string) => <Button key={key} size="sm" variant={filter === key ? "default" : "outline"} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</Button>;
  return <div className="space-y-6">
    <div data-tour="linha-filtros" className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por tipo">{chip("all", "Tudo")}{chip("highlight", "Mais importantes")}{used.map(key => chip(key, categories[key]))}</div>
    {tags.length > 0 && <div data-tour="linha-tags" className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por tag"><Tag aria-hidden className="h-4 w-4 text-primary" />{tags.map(item => <Button key={item.tag} size="sm" className="max-w-full" variant={tag === item.tag ? "default" : "outline"} aria-pressed={tag === item.tag} onClick={() => setPicked(tag === item.tag ? null : item.tag)}><span className="truncate">{item.tag}</span><span className="opacity-70">{item.count}</span></Button>)}</div>}
    {chart.length > 1 && <Card><CardHeader><CardTitle>Registros por ano</CardTitle></CardHeader><CardContent className="h-44"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart} margin={{ top: 4, right: 4, left: -28, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis dataKey="year" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltipStyle} formatter={(value: number) => [value, "Registros"]} /><Bar dataKey="total" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} /></BarChart></ResponsiveContainer></CardContent></Card>}
    {years.length === 0 && <Empty>Nenhum registro com esse filtro.</Empty>}
    {years.map(year => <section key={year}><h3 className="mb-4 text-2xl font-extrabold text-emphasis">{year}</h3><ol className="relative ml-4 space-y-4 border-l border-border pl-7">{shown.filter(item => item.eventDate.startsWith(year)).map(item => {
      const Icon = icons[item.category];
      return <li key={item.id} className="relative"><span className={`absolute -left-[45px] top-3 flex h-8 w-8 items-center justify-center rounded-full border ${item.highlight ? "border-brand-yellow bg-brand-plum text-brand-yellow" : "bg-card text-primary"}`}><Icon aria-hidden className="h-4 w-4" /></span>
        <article data-tour="linha-item" className="rounded-2xl border bg-card p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold text-muted-foreground">{formatDay(item.eventDate, item.datePrecision)} · {categories[item.category]}</p><h4 className="mt-1 font-bold">{item.title}</h4></div><Button data-tour="lapis" size="icon" variant="ghost" aria-label={`Editar: ${item.title}`} onClick={() => onEdit({ type: "event", item })}><Pencil className="h-4 w-4" /></Button></div>
          {item.summary && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{item.summary}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{item.daysOff ? <Badge className="bg-brand-yellow text-brand-ink">{item.daysOff} {item.daysOff === 1 ? "dia" : "dias"} de afastamento</Badge> : null}{item.cid && <Badge variant="outline">CID {item.cid}</Badge>}{[item.place, item.professional].filter(Boolean).join(" · ")}</div>
          {item.tags.length > 0 && <ul className="mt-3 flex flex-wrap gap-2" aria-label="Tags">{item.tags.map(name => <li key={name} className="max-w-full"><button type="button" aria-label={`Ver tudo com a tag ${name}`} onClick={() => { setPicked(tags.find(row => hasTag([row.tag], name))?.tag ?? null); setFilter("all"); }} className="flex min-h-8 max-w-full items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 text-xs font-semibold"><Tag aria-hidden className="h-3 w-3 shrink-0" /><span className="truncate">{name}</span></button></li>)}</ul>}
          <Documents names={item.documents} data={data} /></article></li>;
    })}</ol></section>)}
  </div>;
}
