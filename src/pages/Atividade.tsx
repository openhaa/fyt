import { axis, tooltipStyle } from "@/lib/chart";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/contexts/ProfileContext";
import HealthSignals from "@/components/HealthSignals";
import { api } from "@/lib/api";
import { localDateTimeValue } from "@shared/dates";
import { aggregateAppleHealth } from "@shared/appleHealth";
import { parseStravaActivitiesCsv } from "@shared/strava";
import { Activity, Apple, FileUp, HeartPulse, Save, Smartphone } from "lucide-react";
import type { ActivityInput } from "@/lib/types";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

const sourceLabels = { apple_watch: "Apple Watch", apple_health: "Apple Saúde", strava: "Strava", manual: "Manual", scale: "Balança" };

const fields = [
  ["steps", "Passos", "passos"], ["activeCalories", "Calorias ativas", "kcal"], ["exerciseMinutes", "Exercício", "min"], ["standHours", "Em pé", "h"], ["distanceKm", "Distância", "km"],
  ["restingHeartRate", "FC repouso", "bpm"], ["averageHeartRate", "FC média", "bpm"], ["maxHeartRate", "FC máxima", "bpm"], ["hrvMs", "VFC", "ms"], ["sleepHours", "Sono", "h"],
  ["bloodGlucoseMgDl", "Glicemia", "mg/dL"], ["systolicBp", "Pressão sistólica", "mmHg"], ["diastolicBp", "Pressão diastólica", "mmHg"], ["vo2Max", "VO₂ máx.", "ml/kg/min"],
] as const;

export default function Atividade() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const activity = api.activity.list.useQuery({ profileId, limit: 120 }, { enabled: !!activeProfile });
  const [recordedAt, setRecordedAt] = useState(() => localDateTimeValue());
  const [source, setSource] = useState<"manual" | "apple_health" | "apple_watch" | "strava" | "scale">("apple_watch");
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [importing, setImporting] = useState(false);
  const add = api.activity.save.useMutation({ onError: error => { toast.error(error.message); } });
  const save = () => {
    if (!activeProfile) return;
    const numeric = Object.fromEntries(Object.entries(values).filter(([, value]) => value !== "").map(([key, value]) => [key, Number(value)]));
    const when = new Date(recordedAt).getTime();
    if (!Number.isFinite(when) || Object.values(numeric).some(value => !Number.isFinite(value))) { toast.error("Confira a data e use apenas números."); return; }
    add.mutate({ profileId: activeProfile.id, rows: [{ recordedAt: when, source, ...numeric, notes: notes || null }] }, { onSuccess: () => { setValues({}); setNotes(""); toast.success("Atividade e dados de saúde salvos."); } });
  };

  const importFile = async (file: File, read: (text: string) => ActivityInput[], origin: string) => {
    if (!activeProfile) return;
    setImporting(true);
    let rows: ActivityInput[];
    try { rows = read(await file.text()); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível ler o arquivo."); setImporting(false); return; }
    if (!rows.length) toast.error("Nenhum registro reconhecido neste arquivo.");
    else await add.mutateAsync({ profileId: activeProfile.id, rows }).then(count => toast.success(`${count} registro(s) de ${origin} importado(s).`)).catch(() => {});
    setImporting(false);
  };

  const readAppleHealth = (text: string): ActivityInput[] => {
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.querySelector("parsererror")) throw new Error("Não foi possível processar o XML. Extraia o arquivo export.xml do ZIP do Apple Saúde.");
    const records = Array.from(xml.querySelectorAll("Record")).map(node => ({ type: node.getAttribute("type") ?? "", value: Number(node.getAttribute("value")), unit: node.getAttribute("unit") ?? "", startDate: node.getAttribute("startDate") ?? "" })).filter(item => item.type && Number.isFinite(item.value) && item.startDate);
    return aggregateAppleHealth(records, 60).map(({ date, ...data }) => ({ recordedAt: new Date(`${date}T12:00:00`).getTime(), source: "apple_health", ...data, notes: "Importado do export.xml do Apple Saúde." }));
  };
  const importXml = (file: File) => importFile(file, readAppleHealth, "Apple Saúde");
  const importStrava = (file: File) => importFile(file, text => parseStravaActivitiesCsv(text, 120).map(row => ({ ...row, source: "strava" as const })), "Strava");

  const chart = useMemo(() => [...(activity.data ?? [])].reverse().slice(-14).map(item => ({ date: new Date(item.recordedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), calorias: item.activeCalories ?? 0, passos: item.steps ?? 0 })), [activity.data]);
  const latest = activity.data?.[0];

  return <div className="page-container space-y-7"><div><p className="eyebrow">Apple Saúde e atividade</p><h2 className="text-3xl font-extrabold">Centralize o que o relógio já observa</h2><p className="mt-2 max-w-3xl text-muted-foreground">Registre manualmente, importe o export.xml ou use Strava como fonte.</p></div>
    <div data-tour="ativ-numeros" className="grid gap-4 sm:grid-cols-3"><Metric icon={Activity} label="Passos recentes" value={latest?.steps?.toLocaleString("pt-BR") ?? "—"} /><Metric icon={HeartPulse} label="FC média" value={latest?.averageHeartRate ? `${latest.averageHeartRate} bpm` : "—"} /><Metric icon={Apple} label="Calorias ativas" value={latest?.activeCalories ? `${Math.round(latest.activeCalories)} kcal` : "—"} /></div>
    <HealthSignals activity={activity.data ?? []} />
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]"><Card className="shadow-soft"><CardHeader><CardTitle>Novo registro</CardTitle></CardHeader><CardContent className="space-y-4"><div className="grid grid-cols-2 gap-3"><div><Label htmlFor="activity-recorded-at">Data e hora</Label><Input id="activity-recorded-at" type="datetime-local" value={recordedAt} onChange={event => setRecordedAt(event.target.value)} /></div><div><Label>Fonte</Label><Select value={source} onValueChange={value => setSource(value as typeof source)}><SelectTrigger aria-label="Fonte dos dados de atividade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="apple_watch">Apple Watch</SelectItem><SelectItem value="apple_health">Apple Saúde</SelectItem><SelectItem value="strava">Strava</SelectItem><SelectItem value="manual">Manual</SelectItem><SelectItem value="scale">Balança</SelectItem></SelectContent></Select></div></div><div className="grid gap-3 sm:grid-cols-2">{fields.map(([key, label, unit]) => <div key={key}><Label htmlFor={`activity-${key}`}>{label}</Label><div className="relative"><Input id={`activity-${key}`} className="pr-20" inputMode="decimal" value={values[key] ?? ""} onChange={event => setValues(current => ({ ...current, [key]: event.target.value.replace(",", ".") }))} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{unit}</span></div></div>)}</div><div><Label htmlFor="activity-notes">Observações</Label><Textarea id="activity-notes" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Treino, sono, sintomas ou contexto" /></div><Button data-tour="ativ-salvar" size="lg" className="w-full" onClick={save} disabled={!Object.values(values).some(Boolean) || add.isPending}><Save className="h-4 w-4" /> Salvar registro</Button></CardContent></Card>
      <div className="space-y-5"><Card className="shadow-soft"><CardHeader><CardTitle>Últimos 14 registros</CardTitle></CardHeader><CardContent>{chart.length ? <div className="space-y-4"><div className="h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="date" {...axis} /><YAxis {...axis} /><Tooltip {...tooltipStyle} /><Bar dataKey="calorias" fill="var(--chart-2)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div><div className="space-y-2">{activity.data?.slice(0, 5).map(item => <div key={item.id} className="flex items-center justify-between rounded-xl bg-muted/45 p-3 text-sm"><div><p className="font-semibold">{new Date(item.recordedAt).toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">{item.steps ?? "—"} passos · {item.exerciseMinutes ?? "—"} min · {item.activeCalories != null ? Math.round(item.activeCalories) : "—"} kcal</p></div><Badge variant="outline">{sourceLabels[item.source]}</Badge></div>)}</div></div> : <div className="flex h-[310px] items-center justify-center text-sm text-muted-foreground">Sem registros ainda.</div>}</CardContent></Card><Card><CardHeader><div className="flex items-center gap-2"><FileUp className="h-5 w-5 text-primary" /><CardTitle>Importar Apple Saúde e Strava</CardTitle></div></CardHeader><CardContent className="space-y-4"><Alert><Smartphone className="h-4 w-4" /><AlertTitle>Processamento local</AlertTitle><AlertDescription>Os arquivos são lidos no navegador. O bruto não é armazenado; somente os registros convertidos são salvos no histórico.</AlertDescription></Alert><div data-tour="ativ-importar" className="grid gap-3 sm:grid-cols-2"><Label htmlFor="apple-health-file" className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center"><Apple className="mb-2 h-6 w-6 text-primary" /><span className="font-semibold">{importing ? "Processando…" : "Apple export.xml"}</span><span className="text-xs text-muted-foreground">Até 60 dias consolidados</span></Label><Label htmlFor="strava-file" className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-5 text-center"><Activity className="mb-2 h-6 w-6 text-highlight" /><span className="font-semibold">{importing ? "Processando…" : "Strava activities.csv"}</span><span className="text-xs text-muted-foreground">Até 120 atividades recentes</span></Label></div><Input id="apple-health-file" className="hidden" type="file" accept=".xml,text/xml" disabled={importing} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importXml(file); }} /><Input id="strava-file" className="hidden" type="file" accept=".csv,text/csv" disabled={importing} onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void importStrava(file); }} /><p className="text-xs leading-relaxed text-muted-foreground">Para o Strava, use a exportação da conta e selecione <strong>activities.csv</strong>.</p></CardContent></Card></div>
    </div></div>;
}

function Metric({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) { return <Card className="py-0 shadow-soft"><CardContent className="p-5"><Icon className="h-5 w-5 text-primary" /><p className="mt-4 text-sm text-muted-foreground">{label}</p><p className="text-2xl font-extrabold">{value}</p></CardContent></Card>; }
