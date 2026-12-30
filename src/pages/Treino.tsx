import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import RecordedWorkouts from "@/components/RecordedWorkouts";
import TagInput from "@/components/TagInput";
import { CompareTags, GuidedHistory, useTaggedWorkouts } from "@/components/WorkoutTags";
import WorkoutExecution from "@/components/WorkoutExecution";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { defaultEquipmentByLocation, equipmentOptions, generateWorkout, type EquipmentKey, type GeneratedWorkout, type WorkoutLocation } from "@shared/workout";
import { addTag, removeTag } from "@shared/tags";
import { Activity, AlertTriangle, Building2, Clock3, Dumbbell, Home, Play, ShieldCheck, Waves } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const categoryLabels = { warmup: "Aquecimento", strength: "Força", shoulder: "Ombro", cardio: "Cardio", cooldown: "Volta à calma" };

const locationOptions: Array<{ value: WorkoutLocation; label: string; description: string; icon: typeof Home }> = [
  { value: "full_gym", label: "Academia completa", description: "Máquinas, cabos, pesos e esteira", icon: Building2 },
  { value: "limited_gym", label: "Academia limitada", description: "Equipamentos básicos", icon: Dumbbell },
  { value: "home", label: "Em casa", description: "Peso corporal e elástico", icon: Home },
  { value: "pool", label: "Piscina", description: "Baixo impacto e condicionamento", icon: Waves },
  { value: "outdoor", label: "Ao ar livre", description: "Caminhada e exercícios simples", icon: Activity },
];

export default function Treino() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const workouts = api.workouts.list.useQuery({ profileId, limit: 100 }, { enabled: !!activeProfile });
  const [location, setLocation] = useState<WorkoutLocation>("full_gym");
  const [availableEquipment, setAvailableEquipment] = useState<EquipmentKey[]>(defaultEquipmentByLocation.full_gym);
  const [unlimited, setUnlimited] = useState(false);
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(45);
  const [painLeft, setPainLeft] = useState(activeProfile?.shoulderPainLeft ?? 0);
  const [painRight, setPainRight] = useState(activeProfile?.shoulderPainRight ?? 0);
  const [glucose, setGlucose] = useState("");
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [fasting, setFasting] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const tagged = useTaggedWorkouts();
  const [redFlags, setRedFlags] = useState(false);
  const [runningId, setRunningId] = useState<number | null>(null);
  const [preview, setPreview] = useState<GeneratedWorkout | null>(null);

  const completedCount = workouts.data?.filter(item => item.status === "completed").length ?? 0;
  const durationMinutes = unlimited ? null : Math.max(15, hours * 60 + minutes);
  const createWorkout = api.workouts.create.useMutation({
    onSuccess: () => { toast.success("Treino salvo. A execução guiada está pronta."); },
    onError: error => toast.error(error.message),
  });

  const input = useMemo(() => ({
    durationMinutes, location, completedWorkoutCount: completedCount, shoulderPainLeft: painLeft, shoulderPainRight: painRight,
    preGlucoseMgDl: glucose ? Number(glucose) : null, systolicBp: systolic ? Number(systolic) : null,
    diastolicBp: diastolic ? Number(diastolic) : null, fasting, hasRedFlagSymptoms: redFlags, availableEquipment,
  }), [availableEquipment, completedCount, diastolic, durationMinutes, fasting, glucose, location, painLeft, painRight, redFlags, systolic]);

  const buildWorkout = () => setPreview(generateWorkout(input));

  const saveWorkout = () => {
    if (!activeProfile || !preview || preview.blocked) return;
    createWorkout.mutate({
      session: {
        profileId: activeProfile.id,
        title: preview.title,
        location,
        equipmentNotes: JSON.stringify(availableEquipment),
        plannedDurationMinutes: preview.estimatedMinutes,
        focus: preview.focus,
        preGlucoseMgDl: glucose ? Number(glucose) : null,
        preSystolicBp: systolic ? Number(systolic) : null,
        preDiastolicBp: diastolic ? Number(diastolic) : null,
        shoulderPainLeftBefore: painLeft,
        shoulderPainRightBefore: painRight,
        notes: fasting ? "Treino planejado durante jejum." : null,
        tags,
      },
      exercises: preview.exercises.map((exercise, position) => ({
        exercise: {
          exerciseKey: exercise.key, name: exercise.name, muscleGroup: exercise.muscleGroup, equipment: exercise.equipment,
          videoUrl: exercise.videoUrl, position, plannedSets: exercise.sets, plannedReps: exercise.reps,
          plannedRestSeconds: exercise.restSeconds, metricType: exercise.metricType,
        },
        sets: Array.from({ length: exercise.sets }, (_, index) => ({ setNumber: index + 1, plannedReps: Number(exercise.reps.match(/\d+/)?.[0] ?? 0) || null })),
      })),
    });
  };

  const activeSession = workouts.data?.find(item => item.status === "active" || item.status === "planned");

  // Mantém o treino na tela depois de concluído, até a pessoa fechar o resumo.
  useEffect(() => { if (activeSession) setRunningId(activeSession.id); }, [activeSession?.id]);

  if (workouts.isLoading) return <div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>;
  if (runningId) return <div className="page-container"><WorkoutExecution key={runningId} sessionId={runningId} onFinish={() => { setRunningId(null); setPreview(null); setTags(fasting ? ["Em jejum"] : []); }} /></div>;

  return (
    <div className="page-container space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Treino inteligente</p><h2 className="text-3xl font-extrabold">Monte o treino que cabe no seu dia</h2><p className="mt-2 max-w-2xl text-muted-foreground">O plano gira entre três focos, trabalha o corpo inteiro ao longo do ciclo e adapta exercícios aos ombros e ao local.</p></div>
        <Badge variant="secondary" className="w-fit">Próximo: Treino {(["A", "B", "C"] as const)[completedCount % 3]}</Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="shadow-soft">
          <CardHeader><CardTitle>1. Disponibilidade e ambiente</CardTitle></CardHeader>
          <CardContent className="space-y-6">
            <div data-tour="treino-local" className="grid gap-3 sm:grid-cols-2">
              {locationOptions.map(option => <button key={option.value} type="button" aria-pressed={location === option.value} onClick={() => { setLocation(option.value); setAvailableEquipment(defaultEquipmentByLocation[option.value]); }} className={`rounded-2xl border p-4 text-left transition ${location === option.value ? "border-primary bg-primary/8 ring-2 ring-primary/15" : "hover:bg-muted"}`}><option.icon className="mb-3 h-5 w-5 text-primary" /><p className="font-semibold">{option.label}</p><p className="mt-1 text-xs text-muted-foreground">{option.description}</p></button>)}
            </div>

            <div data-tour="treino-equipamentos">
              <div className="mb-3"><Label>Equipamentos disponíveis hoje</Label><p className="text-xs text-muted-foreground">Desmarque qualquer item indisponível; o plano procurará uma alternativa.</p></div>
              <div className="grid gap-2 sm:grid-cols-2">
                {equipmentOptions.filter(item => location === "pool" ? item.key === "pool" : item.key !== "pool").map(item => {
                  const checked = availableEquipment.includes(item.key);
                  return <label key={item.key} className="flex items-center gap-3 rounded-xl border bg-background p-3 text-sm font-medium"><Checkbox checked={checked} onCheckedChange={value => setAvailableEquipment(current => value === true ? Array.from(new Set([...current, item.key])) : current.filter(key => key !== item.key))} />{item.label}</label>;
                })}
              </div>
            </div>

            <div data-tour="treino-tempo" className="rounded-2xl bg-muted/55 p-4">
              <div className="mb-4 flex items-center justify-between"><div><Label>Tempo total disponível</Label><p className="text-xs text-muted-foreground">Do início ao fim da atividade</p></div><div className="flex items-center gap-2"><Switch aria-label="Sem limitação de tempo" checked={unlimited} onCheckedChange={setUnlimited} /><span className="text-xs font-semibold">Sem limite</span></div></div>
              {!unlimited && <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="hours">Horas</Label><Input id="hours" type="number" min={0} max={3} value={hours} onChange={event => setHours(Number(event.target.value))} /></div><div><Label htmlFor="minutes">Minutos</Label><Input id="minutes" type="number" min={0} max={59} value={minutes} onChange={event => setMinutes(Number(event.target.value))} /></div></div>}
            </div>

            <div data-tour="treino-dor" className="space-y-6"><div><div className="mb-3 flex justify-between"><Label>Dor no ombro esquerdo</Label><span className="text-sm font-bold">{painLeft}/10</span></div><Slider aria-label="Dor no ombro esquerdo" aria-valuetext={`${painLeft} de 10`} value={[painLeft]} onValueChange={value => setPainLeft(value[0] ?? 0)} max={10} step={1} /></div>
            <div><div className="mb-3 flex justify-between"><Label>Dor no ombro direito</Label><span className="text-sm font-bold">{painRight}/10</span></div><Slider aria-label="Dor no ombro direito" aria-valuetext={`${painRight} de 10`} value={[painRight]} onValueChange={value => setPainRight(value[0] ?? 0)} max={10} step={1} /></div></div>

            <div data-tour="treino-medidas" className="grid grid-cols-3 gap-3"><div><Label htmlFor="glucose">Glicemia</Label><Input id="glucose" inputMode="decimal" value={glucose} onChange={event => setGlucose(event.target.value)} placeholder="mg/dL" /></div><div><Label htmlFor="sys">Pressão sist.</Label><Input id="sys" inputMode="numeric" value={systolic} onChange={event => setSystolic(event.target.value)} placeholder="mmHg" /></div><div><Label htmlFor="dia">Pressão diast.</Label><Input id="dia" inputMode="numeric" value={diastolic} onChange={event => setDiastolic(event.target.value)} placeholder="mmHg" /></div></div>
            <div className="flex items-center justify-between rounded-xl border p-3"><div><p className="text-sm font-semibold">Estou em jejum</p><p className="text-xs text-muted-foreground">A intensidade será mantida moderada.</p></div><Switch aria-label="Estou em jejum durante este treino" checked={fasting} onCheckedChange={value => { setFasting(value); setTags(current => value ? addTag(current, "Em jejum", tagged.known) : removeTag(current, "Em jejum")); }} /></div>
            <div><Label htmlFor="novo-treino-tags">Tags do treino (opcional)</Label><p className="mb-2 text-xs text-muted-foreground">Servem só para comparar depois. Não mudam o plano.</p><TagInput id="novo-treino-tags" tags={tags} known={tagged.known} placeholder="Digite e aperte Enter" onChange={setTags} /></div>
            <label data-tour="treino-alerta" className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-3"><Checkbox checked={redFlags} onCheckedChange={value => setRedFlags(value === true)} /><span className="text-sm"><strong>Tenho algum sintoma de alerta agora</strong><br /><span className="text-muted-foreground">Dor no peito, tontura, fraqueza súbita, alteração visual, palpitação persistente ou falta de ar incomum.</span></span></label>
            <Button data-tour="treino-criar" className="w-full" size="lg" onClick={buildWorkout}><ShieldCheck className="h-4 w-4" /> Criar treino seguro</Button>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {!preview ? <Card className="border-dashed"><CardContent className="flex min-h-[520px] flex-col items-center justify-center p-8 text-center"><Clock3 className="mb-5 h-12 w-12 text-primary" /><h3 className="text-2xl font-bold">Seu treino aparecerá aqui</h3><p className="mt-2 max-w-md text-muted-foreground">Informe o tempo e faça a checagem rápida. Aquecimento, força, cardio e volta à calma entram na conta.</p></CardContent></Card> : <>
            <div data-tour="treino-avisos" className="space-y-4">{preview.warnings.map((warning, index) => <Alert key={index} variant={preview.blocked ? "destructive" : "default"}><AlertTriangle className="h-4 w-4" /><AlertTitle>{preview.blocked ? "Treino bloqueado" : "Atenção"}</AlertTitle><AlertDescription>{warning}</AlertDescription></Alert>)}</div>
            <Card data-tour="treino-plano" className="shadow-soft"><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Ciclo {preview.cycle} de 3</p><CardTitle className="text-2xl">{preview.title}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{preview.focus}</p></div><Badge>{preview.estimatedMinutes} min estimados</Badge></div></CardHeader><CardContent className="space-y-3">{preview.exercises.map((exercise, index) => <div key={`${exercise.key}-${index}`} className="flex items-center gap-4 rounded-2xl bg-muted/55 p-4"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-background text-sm font-bold shadow-sm">{index + 1}</div><div className="min-w-0 flex-1"><p className="font-semibold">{exercise.name}</p><p className="text-xs text-muted-foreground">{exercise.sets} série(s) · {exercise.reps} · descanso {exercise.restSeconds}s</p></div><Badge variant="outline">{categoryLabels[exercise.category]}</Badge></div>)}<Button data-tour="treino-iniciar" className="mt-3 w-full" size="lg" disabled={preview.blocked || createWorkout.isPending} onClick={saveWorkout}><Play className="h-4 w-4" /> Salvar e iniciar treino</Button></CardContent></Card>
          </>}
        </div>
      </div>
      <CompareTags workouts={tagged.workouts} used={tagged.used} />
      <GuidedHistory workouts={tagged.workouts} known={tagged.known} />
      <RecordedWorkouts known={tagged.known} />
    </div>
  );
}
