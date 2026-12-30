import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/saude/shared";
import { daysAfterDose, intensities, symptoms, symptomSummary } from "@shared/treatment";
import { Pencil, ShieldAlert } from "lucide-react";
import { dayOf, plural, type Edit, type TreatmentData } from "./shared";

const signs = [
  ["Dor forte na barriga que não passa", "Com ou sem vômito, às vezes indo para as costas. Pode ser pancreatite."],
  ["Vômito ou diarreia que não param", "Causam desidratação e podem prejudicar os rins."],
  ["Inchaço no rosto ou na garganta, falta de ar", "Sinais de alergia grave. Ligue para o 192."],
  ["Dor no lado direito da barriga, febre ou pele amarelada", "Podem vir da vesícula."],
  ["Mudança na visão", "Importante para quem tem diabetes."],
  ["Tremor, suor frio, confusão", "Podem ser glicose baixa, mais comum com insulina ou sulfonilureia."],
];

export default function Sintomas({ data, onEdit }: { data: TreatmentData; onEdit: Edit }) {
  const summary = symptomSummary(data.symptoms);
  return <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_0.8fr]">
    <div className="space-y-6">
      {summary.length > 0 && <Card><CardHeader><CardTitle>Mais frequentes</CardTitle></CardHeader><CardContent><ul className="grid gap-2 sm:grid-cols-2">{summary.slice(0, 6).map(item => <li key={item.symptom} className="rounded-xl bg-muted/45 p-3 text-sm"><p className="font-semibold">{symptoms[item.symptom]}</p><p className="text-xs text-muted-foreground">{plural(item.count, "vez", "vezes")} · mais forte: {intensities[item.worst].toLowerCase()} · última em {dayOf(item.last)}</p></li>)}</ul></CardContent></Card>}
      <Card data-tour="sint-diario"><CardHeader><CardTitle>Diário</CardTitle></CardHeader><CardContent>{data.symptoms.length ? <ul className="space-y-2">{data.symptoms.map(item => {
        const days = daysAfterDose(data.doses, item.recordedAt);
        return <li key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/45 p-3"><div className="min-w-0"><p className="font-semibold">{symptoms[item.symptom]} <Badge variant={item.intensity === 3 ? "destructive" : "outline"} className="ml-1">{intensities[item.intensity]}</Badge></p><p className="text-xs text-muted-foreground">{new Date(item.recordedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}{days !== null && ` · ${days === 0 ? "no dia da aplicação" : `${plural(days, "dia", "dias")} depois da aplicação`}`}{item.notes && ` · ${item.notes}`}</p></div><Button size="icon" variant="ghost" aria-label={`Editar ${symptoms[item.symptom]} de ${dayOf(item.recordedAt)}`} onClick={() => onEdit({ type: "symptom", item })}><Pencil className="h-4 w-4" /></Button></li>;
      })}</ul> : <Empty>Nenhum sintoma registrado. Anotar o que sentiu e quando ajuda o médico a ajustar o tratamento.</Empty>}</CardContent></Card>
    </div>
    <Card data-tour="sint-ajuda" className="border-destructive/40"><CardHeader><CardTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-destructive" /> Quando procurar ajuda</CardTitle><p className="text-sm text-muted-foreground">Sinais que a bula manda levar a sério. Não espere a próxima consulta.</p></CardHeader><CardContent><ul className="space-y-3 text-sm">{signs.map(([title, text]) => <li key={title}><p className="font-semibold">{title}</p><p className="text-muted-foreground">{text}</p></li>)}</ul></CardContent></Card>
  </div>;
}
