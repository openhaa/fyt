import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { localDateKey } from "@shared/dates";
import { recommendGoals } from "@shared/goals";
import { Activity, Apple, Clock3, Droplets, Flame, Footprints, Moon, Save, Sparkles, TimerReset, Watch } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const goalFields = [
  ["moveCalories", "Movimento", "kcal", Flame], ["exerciseMinutes", "Exercício", "min", Activity], ["standHours", "Em pé", "h", Clock3], ["steps", "Passos", "passos", Footprints],
  ["waterMl", "Água", "ml", Droplets], ["sleepHours", "Sono", "h", Moon], ["weeklyWorkoutDays", "Treinos por semana", "dias", TimerReset], ["weeklyAerobicMinutes", "Aeróbico semanal", "min", Activity],
] as const;

export default function Metas() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const latest = api.goals.latest.useQuery({ profileId }, { enabled: !!activeProfile });
  const activity = api.activity.list.useQuery({ profileId, limit: 30 }, { enabled: !!activeProfile });
  const [values, setValues] = useState<Record<string, number>>({});
  const recommendation = useMemo(() => recommendGoals({ recentActivity: activity.data ?? [], current: latest.data ?? null }), [activity.data, latest.data]);
  const recommendationValues = useMemo(() => {
    const { rationale: _rationale, ...numericValues } = recommendation;
    return numericValues;
  }, [recommendation]);
  useEffect(() => {
    const source = latest.data ?? recommendationValues;
    setValues({ moveCalories: source.moveCalories, exerciseMinutes: source.exerciseMinutes, standHours: source.standHours, steps: source.steps, waterMl: source.waterMl, sleepHours: source.sleepHours, weeklyWorkoutDays: source.weeklyWorkoutDays, weeklyAerobicMinutes: source.weeklyAerobicMinutes, targetWeightKg: latest.data?.targetWeightKg ?? 0 });
  }, [latest.data, recommendationValues]);
  const save = api.goals.save.useMutation({ onSuccess: () => { toast.success("Metas salvas. Ajuste os três anéis manualmente no Apple Watch."); }, onError: error => toast.error(error.message) });
  const today = activity.data?.find(item => new Date(item.recordedAt).toDateString() === new Date().toDateString());
  if (!activeProfile) return null;
  const saveGoals = () => save.mutate({ profileId: activeProfile.id, effectiveDate: localDateKey(), moveCalories: Math.round(values.moveCalories ?? 350), exerciseMinutes: Math.round(values.exerciseMinutes ?? 30), standHours: Math.round(values.standHours ?? 10), steps: Math.round(values.steps ?? 6000), waterMl: Math.round(values.waterMl ?? 2500), sleepHours: values.sleepHours ?? 7.5, weeklyWorkoutDays: Math.round(values.weeklyWorkoutDays ?? 3), weeklyAerobicMinutes: Math.round(values.weeklyAerobicMinutes ?? 150), targetWeightKg: values.targetWeightKg || null, notes: recommendation.rationale });

  return <div className="page-container space-y-7"><div><p className="eyebrow">Metas diárias</p><h2 className="text-3xl font-extrabold">Metas para orientar, não para punir</h2><p className="mt-2 max-w-3xl text-muted-foreground">Comece conservador, observe sintomas e aumente pouco a pouco. Calorias do relógio são estimativas úteis para tendência.</p></div>
    <div data-tour="metas-aneis" className="grid gap-4 sm:grid-cols-3"><Ring label="Movimento" value={today?.activeCalories ?? 0} goal={values.moveCalories ?? 350} unit="kcal" color="var(--chart-2)" /><Ring label="Exercício" value={today?.exerciseMinutes ?? 0} goal={values.exerciseMinutes ?? 30} unit="min" color="var(--chart-1)" /><Ring label="Em pé" value={today?.standHours ?? 0} goal={values.standHours ?? 10} unit="h" color="var(--chart-3)" /></div>
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]"><Card className="shadow-soft"><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle>Configurar metas</CardTitle><Button data-tour="metas-sugestao" variant="outline" onClick={() => setValues(current => ({ ...current, ...recommendationValues }))}><Sparkles className="h-4 w-4" /> Aplicar sugestão</Button></div></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">{goalFields.map(([key, label, unit, Icon]) => <div key={key} className="rounded-2xl border p-4"><div className="mb-3 flex items-center gap-2"><Icon className="h-4 w-4 text-primary" /><Label htmlFor={`goal-${key}`}>{label}</Label></div><div className="relative"><Input id={`goal-${key}`} className="pr-20" inputMode="decimal" value={values[key] ?? ""} onChange={event => setValues(current => ({ ...current, [key]: Number(event.target.value) }))} /><span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">{unit}</span></div></div>)}<div className="rounded-2xl border p-4 sm:col-span-2"><Label htmlFor="goal-weight">Meta de peso (kg)</Label><Input id="goal-weight" className="mt-2" inputMode="decimal" value={values.targetWeightKg || ""} onChange={event => setValues(current => ({ ...current, targetWeightKg: Number(event.target.value) }))} /></div><Button data-tour="metas-salvar" size="lg" className="sm:col-span-2" onClick={saveGoals} disabled={save.isPending}><Save className="h-4 w-4" /> Salvar metas</Button></CardContent></Card>
      <div className="space-y-4"><Alert><Sparkles className="h-4 w-4" /><AlertTitle>Sugestão atual</AlertTitle><AlertDescription>{recommendation.rationale} Sugestão: {recommendation.moveCalories} kcal, {recommendation.exerciseMinutes} min, {recommendation.standHours} h e {recommendation.steps.toLocaleString("pt-BR")} passos.</AlertDescription></Alert><Card data-tour="metas-relogio"><CardHeader><div className="flex items-center gap-2"><Watch className="h-5 w-5 text-primary" /><CardTitle>Como ajustar no Apple Watch</CardTitle></div></CardHeader><CardContent className="space-y-3 text-sm text-muted-foreground"><p><strong className="text-foreground">1.</strong> Abra o app Atividade no relógio.</p><p><strong className="text-foreground">2.</strong> Toque no resumo dos anéis e em “Alterar Metas”.</p><p><strong className="text-foreground">3.</strong> Informe Movimento, Exercício e Em Pé salvos aqui.</p><p><strong className="text-foreground">4.</strong> Revise semanalmente; não aumente após uma única semana atípica.</p><Badge variant="secondary" className="max-w-full shrink whitespace-normal"><Apple className="mr-1 h-3 w-3" /> Ajuste manual; integração HealthKit fica para o app futuro</Badge></CardContent></Card></div>
    </div></div>;
}

function Ring({ label, value, goal, unit, color }: { label: string; value: number; goal: number; unit: string; color: string }) { const pct = Math.min(100, Math.round((value / Math.max(1, goal)) * 100)); return <Card className="py-0 shadow-soft"><CardContent className="flex items-center gap-5 p-5"><div className="relative flex h-24 w-24 items-center justify-center rounded-full" style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, color-mix(in srgb, ${color} 14%, transparent) 0)` }}><div className="flex h-16 w-16 items-center justify-center rounded-full bg-card"><span className="text-xl font-bold">{pct}%</span></div></div><div><p className="font-semibold">{label}</p><p className="mt-1 text-sm text-muted-foreground">{Math.round(value)} / {Math.round(goal)} {unit}</p></div></CardContent></Card>; }
