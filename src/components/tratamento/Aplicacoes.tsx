import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/saude/shared";
import { formatDay } from "@shared/health";
import { calendarDays, phases, sites, suggestSite, type Site } from "@shared/treatment";
import { MapPin, Pencil, TrendingUp } from "lucide-react";
import { dayOf, number, plural, type Edit, type TreatmentData } from "./shared";

export default function Aplicacoes({ data, now, onEdit }: { data: TreatmentData; now: number; onEdit: Edit }) {
  const steps = phases(data.doses), suggested = suggestSite(data.doses), plan = data.plan;
  if (!data.doses.length) return <Empty>Nenhuma aplicação registrada. Use “Aplicação” para lançar a de hoje ou as que você já fez, com a data de cada uma.</Empty>;
  const lastUse = (key: Site) => data.doses.find(item => item.site === key)?.takenAt;
  return <div className="grid items-start gap-6 lg:grid-cols-2">
    <Card data-tour="trat-linha"><CardHeader><CardTitle className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary" /> Linha das doses</CardTitle></CardHeader><CardContent>
      <ol className="relative ml-2 space-y-4 border-l border-border pl-6">{steps.map((step, index) => {
        const current = index === steps.length - 1, weeks = Math.floor(calendarDays(step.from, current ? now : steps[index + 1].from) / 7);
        return <li key={step.from} className="relative"><span aria-hidden className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-card ${current ? "bg-brand-yellow" : "bg-primary"}`} /><p className="font-bold">{number(step.doseMg)} mg {current && <Badge variant="secondary" className="ml-1">atual</Badge>}</p><p className="text-sm text-muted-foreground">{step.medication} · desde {dayOf(step.from)} · {plural(step.count, "aplicação", "aplicações")}{weeks > 0 && ` · ${plural(weeks, "semana", "semanas")}`}</p></li>;
      })}
      {plan?.nextDoseMg != null && <li className="relative"><span aria-hidden className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-muted-foreground bg-card" /><p className="font-bold">{number(plan.nextDoseMg)} mg <Badge variant="outline" className="ml-1">próxima etapa</Badge></p><p className="text-sm text-muted-foreground">{plan.nextDoseFrom ? `A partir de ${formatDay(plan.nextDoseFrom)}, c` : "C"}onforme o que você anotou do seu médico.</p></li>}</ol>
      <Button variant="outline" size="sm" className="mt-5" onClick={() => onEdit({ type: "plan" })}><Pencil className="h-4 w-4" /> {plan?.nextDoseMg != null ? "Alterar próxima etapa" : "Anotar próxima etapa do médico"}</Button>
    </CardContent></Card>
    <Card data-tour="trat-rodizio"><CardHeader><CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5 text-primary" /> Rodízio do local</CardTitle><p className="text-sm text-muted-foreground">Sugestão para a próxima: <strong className="text-foreground">{sites[suggested]}</strong>, o local há mais tempo sem uso.</p></CardHeader><CardContent>
      <ul className="grid grid-cols-2 gap-2">{(Object.keys(sites) as Site[]).map(key => { const used = lastUse(key); return <li key={key} className={`rounded-xl border p-3 text-sm ${key === suggested ? "border-brand-yellow bg-brand-yellow/10" : ""}`}><p className="font-semibold">{sites[key]}</p><p className="text-xs text-muted-foreground">{used ? `${dayOf(used)}` : "sem registro"}</p></li>; })}</ul>
      <p className="mt-3 text-xs text-muted-foreground">Na mesma região, mude o ponto a cada vez. O braço costuma precisar da ajuda de outra pessoa.</p>
    </CardContent></Card>
    <Card className="lg:col-span-2"><CardHeader><CardTitle>Aplicações</CardTitle></CardHeader><CardContent><ul className="space-y-2">{data.doses.map(item => <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/45 p-3"><div className="min-w-0"><p className="font-semibold">{new Date(item.takenAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {number(item.doseMg)} mg</p><p className="text-xs text-muted-foreground">{[item.medication, item.site && sites[item.site], item.notes].filter(Boolean).join(" · ")}</p></div><Button data-tour="lapis" size="icon" variant="ghost" aria-label={`Editar aplicação de ${dayOf(item.takenAt)}`} onClick={() => onEdit({ type: "dose", item })}><Pencil className="h-4 w-4" /></Button></li>)}</ul></CardContent></Card>
  </div>;
}
