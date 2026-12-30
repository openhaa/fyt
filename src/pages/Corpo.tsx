import { axis, tooltipStyle } from "@/lib/chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import type { Measurement } from "@/lib/types";
import { localDateTimeValue } from "@shared/dates";
import { Activity, CalendarDays, Droplets, Pencil, Ruler, Scale, Save, Trash2, TrendingDown, X } from "lucide-react";
import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";

type Field = { key: string; label: string; unit: string };
type ChartMode = "weight" | "composition" | "tape";

const bioFields: Field[] = [
  { key: "weightKg", label: "Peso", unit: "kg" }, { key: "bmi", label: "IMC", unit: "" }, { key: "bodyFatPct", label: "Gordura", unit: "%" }, { key: "fatMassKg", label: "Peso da gordura", unit: "kg" }, { key: "leanMassKg", label: "Massa magra", unit: "kg" },
  { key: "skeletalMusclePct", label: "Massa muscular esquelética", unit: "%" }, { key: "skeletalMuscleKg", label: "Peso muscular esquelético", unit: "kg" }, { key: "muscleMassPct", label: "Massa muscular", unit: "%" }, { key: "muscleMassKg", label: "Peso da massa muscular", unit: "kg" },
  { key: "visceralFat", label: "Gordura visceral", unit: "nível" }, { key: "waterPct", label: "Água corporal", unit: "%" }, { key: "waterKg", label: "Peso da água", unit: "kg" }, { key: "metabolismKcal", label: "Metabolismo basal", unit: "kcal/dia" }, { key: "obesityPct", label: "Obesidade", unit: "%" },
];
const tapeFields: Field[] = [
  { key: "neckCm", label: "Pescoço", unit: "cm" }, { key: "shoulderCm", label: "Ombro", unit: "cm" }, { key: "chestCm", label: "Peito", unit: "cm" }, { key: "waistCm", label: "Cintura", unit: "cm" },
  { key: "leftArmCm", label: "Braço esquerdo", unit: "cm" }, { key: "rightArmCm", label: "Braço direito", unit: "cm" }, { key: "leftForearmCm", label: "Antebraço esquerdo", unit: "cm" }, { key: "rightForearmCm", label: "Antebraço direito", unit: "cm" },
  { key: "upperAbdomenCm", label: "Abdômen superior", unit: "cm" }, { key: "lowerAbdomenCm", label: "Abdômen inferior", unit: "cm" }, { key: "leftThighCm", label: "Coxa esquerda", unit: "cm" }, { key: "rightThighCm", label: "Coxa direita", unit: "cm" },
  { key: "leftCalfCm", label: "Panturrilha esquerda", unit: "cm" }, { key: "rightCalfCm", label: "Panturrilha direita", unit: "cm" }, { key: "hipCm", label: "Quadril", unit: "cm" },
];
const allFields = [...bioFields, ...tapeFields];

function measurementToForm(item: Measurement) {
  const next: Record<string, string> = {};
  for (const field of allFields) {
    const value = item[field.key as keyof Measurement];
    if (typeof value === "number") next[field.key] = String(value);
  }
  return next;
}

export default function Corpo() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const measurements = api.measurements.list.useQuery({ profileId, limit: 100 }, { enabled: !!activeProfile });
  const [recordedAt, setRecordedAt] = useState(() => localDateTimeValue());
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [chartMode, setChartMode] = useState<ChartMode>("weight");
  const [chartRange, setChartRange] = useState(16);
  const add = api.measurements.add.useMutation({ onSuccess: () => { resetForm(); toast.success("Medição corporal salva e disponível no histórico."); }, onError: error => toast.error(error.message) });
  const update = api.measurements.update.useMutation({ onSuccess: () => { resetForm(); toast.success("Medição corporal atualizada."); }, onError: error => toast.error(error.message) });
  const remove = api.measurements.remove.useMutation({ onSuccess: () => { toast.success("Medição removida."); }, onError: error => toast.error(error.message) });

  function resetForm() {
    setEditingId(null);
    setRecordedAt(localDateTimeValue());
    setValues({});
    setNotes("");
  }

  const setValue = (key: string, value: string) => setValues(current => ({ ...current, [key]: value }));
  const hasValue = Object.values(values).some(value => value.trim() !== "");
  const isSaving = add.isPending || update.isPending;

  const save = () => {
    if (!activeProfile) { toast.error("Aguarde o carregamento do perfil antes de salvar."); return; }
    if (!hasValue) { toast.error("Informe pelo menos uma medida antes de salvar."); return; }
    const numericEntries = Object.entries(values).filter(([, value]) => value.trim() !== "").map(([key, value]) => [key, Number(value)] as const);
    if (numericEntries.some(([, value]) => !Number.isFinite(value))) { toast.error("Confira os valores: use apenas números."); return; }
    const data = { recordedAt: new Date(recordedAt).getTime(), ...Object.fromEntries(numericEntries), notes: notes.trim() || null };
    if (!Number.isFinite(data.recordedAt) || data.recordedAt <= 0) { toast.error("Informe uma data e hora válidas."); return; }
    if (editingId) update.mutate({ measurementId: editingId, data });
    else add.mutate({ profileId: activeProfile.id, data });
  };

  const editMeasurement = (item: Measurement) => {
    setEditingId(item.id);
    setRecordedAt(localDateTimeValue(new Date(item.recordedAt)));
    setValues(measurementToForm(item));
    setNotes(item.notes ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deleteMeasurement = (item: Measurement) => {
    if (!window.confirm(`Excluir a coleta de ${new Date(item.recordedAt).toLocaleString("pt-BR")}?`)) return;
    remove.mutate({ measurementId: item.id });
  };

  const chart = useMemo(() => [...(measurements.data ?? [])].reverse().slice(-chartRange).map(item => ({
    date: new Date(item.recordedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
    peso: item.weightKg,
    gordura: item.bodyFatPct,
    gorduraKg: item.fatMassKg,
    magra: item.leanMassKg,
    musculo: item.muscleMassKg,
    agua: item.waterPct,
    cintura: item.waistCm,
    quadril: item.hipCm,
    peito: item.chestCm,
    abdomenSuperior: item.upperAbdomenCm,
    abdomenInferior: item.lowerAbdomenCm,
    bracoEsquerdo: item.leftArmCm,
    bracoDireito: item.rightArmCm,
    coxaEsquerda: item.leftThighCm,
    coxaDireita: item.rightThighCm,
  })), [chartRange, measurements.data]);
  const chartLines = chartMode === "weight"
    ? [{ key: "peso", label: "Peso (kg)", color: "var(--chart-1)" }]
    : chartMode === "composition"
      ? [{ key: "gordura", label: "Gordura (%)", color: "var(--chart-2)" }, { key: "gorduraKg", label: "Gordura (kg)", color: "var(--chart-3)" }, { key: "magra", label: "Massa magra (kg)", color: "var(--chart-1)" }, { key: "musculo", label: "Massa muscular (kg)", color: "var(--chart-4)" }, { key: "agua", label: "Água (%)", color: "var(--chart-5)" }]
      : [{ key: "cintura", label: "Cintura", color: "var(--chart-1)" }, { key: "quadril", label: "Quadril", color: "var(--chart-2)" }, { key: "peito", label: "Peito", color: "var(--chart-3)" }, { key: "abdomenSuperior", label: "Abdômen sup.", color: "var(--chart-4)" }, { key: "abdomenInferior", label: "Abdômen inf.", color: "var(--chart-5)" }];
  const latest = measurements.data?.[0];

  return <div className="page-container space-y-7"><div><p className="eyebrow">Corpo e bioimpedância</p><h2 className="text-3xl font-extrabold">Acompanhe tendências, não um único número</h2><p className="mt-2 max-w-3xl text-muted-foreground">Registre sempre em condições semelhantes. Bioimpedância varia com hidratação, horário, refeição e treino.</p></div>
    <div className="grid gap-4 sm:grid-cols-3"><Summary icon={Scale} label="Peso recente" value={latest?.weightKg != null ? `${latest.weightKg.toFixed(1)} kg` : "—"} /><Summary icon={TrendingDown} label="Gordura corporal" value={latest?.bodyFatPct != null ? `${latest.bodyFatPct.toFixed(1)}%` : "—"} /><Summary icon={Droplets} label="Água corporal" value={latest?.waterPct != null ? `${latest.waterPct.toFixed(1)}%` : "—"} /></div>
    <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]"><Card className="shadow-soft"><CardHeader><div className="flex items-center justify-between gap-3"><CardTitle>{editingId ? "Editar coleta" : "Nova coleta"}</CardTitle><Badge variant="secondary"><CalendarDays className="mr-1 h-3 w-3" /> com data e hora</Badge></div>{editingId && <p className="mt-2 text-sm text-muted-foreground">Altere os campos necessários e salve novamente. Campos vazios não apagam dados existentes.</p>}</CardHeader><CardContent><div className="mb-5"><Label htmlFor="body-date">Data da coleta</Label><Input id="body-date" type="datetime-local" value={recordedAt} onChange={event => setRecordedAt(event.target.value)} /></div><Tabs defaultValue="bio"><TabsList data-tour="corpo-abas" className="grid w-full grid-cols-2"><TabsTrigger value="bio">Balança</TabsTrigger><TabsTrigger value="tape">Fita métrica</TabsTrigger></TabsList><TabsContent value="bio" className="mt-5 grid gap-3 sm:grid-cols-2">{bioFields.map(field => <MeasureField key={field.key} field={field} value={values[field.key] ?? ""} onChange={value => setValue(field.key, value)} />)}</TabsContent><TabsContent value="tape" className="mt-5 grid gap-3 sm:grid-cols-2">{tapeFields.map(field => <MeasureField key={field.key} field={field} value={values[field.key] ?? ""} onChange={value => setValue(field.key, value)} />)}</TabsContent></Tabs><div className="mt-4"><Label htmlFor="body-notes">Observações</Label><Textarea id="body-notes" value={notes} onChange={event => setNotes(event.target.value)} placeholder="Horário, hidratação, jejum ou condição da medição" /></div><div className="mt-5 flex flex-col gap-2 sm:flex-row"><Button data-tour="corpo-salvar" className="w-full" size="lg" onClick={save} disabled={isSaving || remove.isPending}><Save className="h-4 w-4" /> {editingId ? "Salvar alterações" : "Salvar coleta"}</Button>{editingId && <Button className="w-full sm:w-auto" size="lg" variant="outline" onClick={resetForm} disabled={isSaving}><X className="h-4 w-4" /> Cancelar edição</Button>}</div></CardContent></Card>
      <div className="space-y-5"><Card data-tour="corpo-grafico" className="shadow-soft"><CardHeader><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>Evolução ao longo do tempo</CardTitle><div className="flex items-center gap-1 rounded-xl bg-muted p-1" role="tablist" aria-label="Métrica do gráfico"><Button size="sm" variant={chartMode === "weight" ? "default" : "ghost"} onClick={() => setChartMode("weight")} role="tab" aria-selected={chartMode === "weight"}>Peso</Button><Button size="sm" variant={chartMode === "composition" ? "default" : "ghost"} onClick={() => setChartMode("composition")} role="tab" aria-selected={chartMode === "composition"}>Composição</Button><Button size="sm" variant={chartMode === "tape" ? "default" : "ghost"} onClick={() => setChartMode("tape")} role="tab" aria-selected={chartMode === "tape"}>Medidas</Button></div></div><div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Passe o cursor ou toque nos pontos para consultar os valores.</p><div className="flex items-center gap-1" aria-label="Período do gráfico"><Button size="sm" variant={chartRange === 8 ? "outline" : "ghost"} onClick={() => setChartRange(8)}>8</Button><Button size="sm" variant={chartRange === 16 ? "outline" : "ghost"} onClick={() => setChartRange(16)}>16</Button><Button size="sm" variant={chartRange === 100 ? "outline" : "ghost"} onClick={() => setChartRange(100)}>Tudo</Button></div></div></CardHeader><CardContent className="h-[360px]">{chart.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{ top: 8, right: 8, left: -12, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="date" {...axis} tickMargin={8} /><YAxis {...axis} width={42} domain={["dataMin - 2", "dataMax + 2"]} tickFormatter={(value: number) => String(Math.round(value))} /><Tooltip {...tooltipStyle} formatter={(value: number | string, name: string) => [typeof value === "number" ? value.toFixed(1) : value, chartLines.find(line => line.key === name)?.label ?? name]} /><Legend formatter={value => <span className="text-muted-foreground">{chartLines.find(line => line.key === value)?.label ?? value}</span>} />{chartLines.map(line => <Line key={line.key} type="monotone" dataKey={line.key} name={line.key} stroke={line.color} strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} connectNulls />)}</LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Registre duas ou mais coletas para visualizar a tendência.</div>}</CardContent></Card><Card data-tour="corpo-coletas"><CardHeader><CardTitle className="flex items-center gap-2"><Ruler className="h-5 w-5 text-primary" /> Últimas coletas</CardTitle></CardHeader><CardContent className="space-y-2">{measurements.isLoading ? <p className="text-sm text-muted-foreground">Carregando histórico…</p> : measurements.data?.length ? measurements.data.slice(0, 10).map(item => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl bg-muted/45 p-3"><div className="min-w-0"><p className="font-semibold">{new Date(item.recordedAt).toLocaleString("pt-BR")}{item.source === "apple_health" && <span className="ml-2 text-xs font-normal text-muted-foreground">Apple Saúde</span>}</p><p className="text-xs text-muted-foreground">Peso {item.weightKg ?? "—"} kg · Cintura {item.waistCm ?? "—"} cm · Gordura {item.bodyFatPct ?? "—"}%</p></div><div className="flex shrink-0 items-center gap-2"><Badge variant="outline">{item.weightKg ?? "—"} kg</Badge><Button size="icon" variant="ghost" aria-label="Editar coleta" title="Editar coleta" onClick={() => editMeasurement(item)}><Pencil className="h-4 w-4" /></Button><Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" aria-label="Excluir coleta" title="Excluir coleta" onClick={() => deleteMeasurement(item)} disabled={remove.isPending}><Trash2 className="h-4 w-4" /></Button></div></div>) : <p className="text-sm text-muted-foreground">Sem coletas salvas para este perfil.</p>}</CardContent></Card></div>
    </div></div>;
}

function MeasureField({ field, value, onChange }: { field: Field; value: string; onChange: (value: string) => void }) { return <div><Label htmlFor={`measure-${field.key}`}>{field.label}</Label><div className="relative"><Input id={`measure-${field.key}`} className="pr-16" inputMode="decimal" value={value} onChange={event => onChange(event.target.value.replace(",", "."))} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{field.unit}</span></div></div>; }
function Summary({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) { return <Card className="py-0 shadow-soft"><CardContent className="p-5"><Icon className="h-5 w-5 text-primary" /><p className="mt-4 text-sm text-muted-foreground">{label}</p><p className="text-2xl font-extrabold">{value}</p></CardContent></Card>; }
