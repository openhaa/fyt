import TagInput from "@/components/TagInput";
import { useTaggedWorkouts } from "@/components/WorkoutTags";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { exerciseLibrary } from "@shared/workout";
import { decideFocusWrap } from "@shared/accessibility";
import { AlertTriangle, Check, Clock3, ExternalLink, Flame, HeartPulse, Pause, Play, RefreshCw, RotateCcw, ShieldAlert, SkipForward, Trophy, Video, Watch } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { review } from "@/tutorial/engine";
import type { SkipReason } from "@/lib/types";
type Symptom = "shoulder_pain" | "joint_pain" | "dizziness" | "nausea" | "unusual_shortness_of_breath" | "chest_discomfort" | "palpitations" | "weakness" | "hypoglycemia_signs" | "other";

const locationLabels = { full_gym: "Academia completa", limited_gym: "Academia limitada", home: "Em casa", pool: "Piscina", outdoor: "Ao ar livre" };

const skipLabels: Record<SkipReason, string> = {
  equipment: "Equipamento indisponível", fatigue: "Cansaço", pain: "Dor", shoulder_discomfort: "Desconforto no ombro",
  medical_guidance: "Orientação profissional", other: "Outro motivo",
};

function signalRestFinished() {
  if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 500]);
  try {
    const context = new AudioContext();
    [0, 0.22, 0.44].forEach((offset, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 660 + index * 180;
      gain.gain.setValueAtTime(0.2, context.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + offset + 0.18);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(context.currentTime + offset);
      oscillator.stop(context.currentTime + offset + 0.2);
    });
  } catch { /* sinal visual e vibração permanecem disponíveis */ }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
    const message = new SpeechSynthesisUtterance("Descanso finalizado. Vamos para a próxima série!");
    message.lang = "pt-BR";
    message.rate = 1.05;
    message.volume = 1;
    window.speechSynthesis.speak(message);
  }
}

export default function WorkoutExecution({ sessionId, onFinish }: { sessionId: number; onFinish: () => void }) {
  const workout = api.workouts.get.useQuery({ sessionId });
  const data = workout.data;
  const { known } = useTaggedWorkouts();
  const [painBefore, setPainBefore] = useState(0);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [durationSeconds, setDurationSeconds] = useState("");
  const [distance, setDistance] = useState("");
  const [rpe, setRpe] = useState(6);
  const [activeCalories, setActiveCalories] = useState("");
  const [averageHeartRate, setAverageHeartRate] = useState("");
  const [maxHeartRate, setMaxHeartRate] = useState("");
  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);
  const [finishExerciseAfterRest, setFinishExerciseAfterRest] = useState(false);
  const [skipReason, setSkipReason] = useState<SkipReason>("equipment");
  const [skipNotes, setSkipNotes] = useState("");
  const [replacementKey, setReplacementKey] = useState("");
  const [symptom, setSymptom] = useState<Symptom>("shoulder_pain");
  const [symptomIntensity, setSymptomIntensity] = useState(2);
  const [symptomNotes, setSymptomNotes] = useState("");
  const [cannotDialogOpen, setCannotDialogOpen] = useState(false);
  const [symptomDialogOpen, setSymptomDialogOpen] = useState(false);
  const finishingRef = useRef(false);
  const restDialogRef = useRef<HTMLDivElement>(null);
  const restTriggerRef = useRef<HTMLElement | null>(null);
  const restOriginExerciseIdRef = useRef<number | null>(null);
  const restoreAfterAdvanceRef = useRef(false);
  const restoreFocusPendingRef = useRef(false);

  const onError = (error: Error) => { toast.error(error.message); };
  const updateSession = api.workouts.updateSession.useMutation({ onError });
  const updateExercise = api.workouts.updateExercise.useMutation({ onError });
  const updateSet = api.workouts.updateSet.useMutation({ onError });
  const replaceExercise = api.workouts.replaceExercise.useMutation({ onError, onSuccess: () => { setCannotDialogOpen(false); setReplacementKey(""); toast.success("Exercício substituído e registrado."); } });
  const addSymptom = api.workouts.addSymptom.useMutation({ onError, onSuccess: () => { setSymptomDialogOpen(false); setSymptomNotes(""); toast.success("Sintoma registrado no treino."); } });

  const exercises = data?.exercises ?? [];
  const actionable = exercises.filter(item => item.status !== "skipped");
  const completed = actionable.filter(item => item.status === "completed").length;
  const current = exercises.find(item => item.status === "active") ?? exercises.find(item => item.status === "pending" || item.status === "ready");
  const currentDefinition = current ? exerciseLibrary.find(item => item.key === current.exerciseKey) : undefined;
  const currentSet = current?.sets.find(set => !set.completed);
  const isLastSet = Boolean(current && current.sets.filter(set => !set.completed).length === 1);
  const progress = actionable.length ? Math.round((completed / actionable.length) * 100) : 0;
  const completedSets = exercises.reduce((sum, item) => sum + item.sets.filter(set => set.completed).length, 0);
  const xp = completedSets * 10 + completed * 25;

  useEffect(() => {
    setWeight(""); setReps(""); setDurationSeconds(""); setDistance(""); setRpe(6);
  }, [currentSet?.id]);

  useEffect(() => {
    if (!restRemaining || timerPaused) return;
    const timer = window.setInterval(() => setRestRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [restRemaining, timerPaused]);

  useEffect(() => {
    if (restTotal <= 0) return;
    const dialog = restDialogRef.current;
    dialog?.focus();
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex='-1'])"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable.at(-1)!;
      const activeIndex = focusable.findIndex(element => element === document.activeElement);
      const decision = decideFocusWrap({ shiftKey: event.shiftKey, activeIndex, focusableCount: focusable.length });
      if (decision === "last") { event.preventDefault(); last.focus(); }
      if (decision === "first") { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", keepFocusInside);
    return () => {
      document.removeEventListener("keydown", keepFocusInside);
      restoreFocusPendingRef.current = true;
      if (!restoreAfterAdvanceRef.current) {
        const trigger = restTriggerRef.current;
        window.setTimeout(() => {
          const fallback = document.querySelector<HTMLElement>("[data-workout-rest-trigger]");
          (trigger?.isConnected ? trigger : fallback)?.focus();
          restoreFocusPendingRef.current = false;
          restTriggerRef.current = null;
        }, 0);
      }
    };
  }, [restTotal]);

  useEffect(() => {
    if (!restoreFocusPendingRef.current || !restoreAfterAdvanceRef.current || restTotal> 0) return;
    if (current?.id === restOriginExerciseIdRef.current) return;
    const target = document.querySelector<HTMLElement>("[data-workout-primary-action], [data-workout-finished-action]");
    target?.focus();
    restoreFocusPendingRef.current = false;
    restoreAfterAdvanceRef.current = false;
    restTriggerRef.current = null;
    restOriginExerciseIdRef.current = null;
  }, [current?.id, restTotal]);

  useEffect(() => {
    if (restTotal> 0 && restRemaining === 0 && !finishingRef.current) {
      finishingRef.current = true;
      signalRestFinished();
      if (finishExerciseAfterRest && current) {
        updateExercise.mutate({ exerciseId: current.id, values: { status: "completed", painAfter: painBefore } }, {
          onSuccess: () => { toast.success("Exercício concluído."); },
        });
      } else toast("Descanso finalizado — próxima série!", { icon: "⚡" });
      setRestTotal(0);
      setFinishExerciseAfterRest(false);
      window.setTimeout(() => { finishingRef.current = false; }, 500);
    }
  }, [current, finishExerciseAfterRest, onFinish, painBefore, restRemaining, restTotal]);

  // O treino termina quando não resta exercício pendente, seja a última etapa com descanso, sem descanso ou pulada.
  const sessionStatus = data?.session.status;
  const allDone = Boolean(data && !current && (sessionStatus === "planned" || sessionStatus === "active"));
  const finishSession = () => updateSession.mutate(
    { sessionId, values: { status: completed ? "completed" : "cancelled", finishedAt: Date.now(), xpEarned: xp } },
    { onSuccess: () => { if (completed) toast.success("Treino concluído!"); } },
  );
  const closingRef = useRef(false);
  useEffect(() => {
    if (!allDone || closingRef.current) return;
    closingRef.current = true;
    finishSession();
  }, [allDone]);

  const beginExercise = () => {
    if (!current) return;
    if (data?.session.status === "planned") updateSession.mutate({ sessionId, values: { status: "active", startedAt: Date.now() } });
    updateExercise.mutate({ exerciseId: current.id, values: { status: "active", painBefore } });
  };

  const completeSetAndRest = () => {
    if (!current || !currentSet) return;
    restTriggerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const actualReps = reps ? Number(reps) : currentSet.plannedReps ?? null;
    updateSet.mutate({ setId: currentSet.id, values: {
      weightKg: weight ? Number(weight) : null,
      completedReps: actualReps,
      durationSeconds: durationSeconds ? Number(durationSeconds) : null,
      distanceMeters: distance ? Number(distance) : null,
      rpe,
      completed: true,
      completedAt: Date.now(),
    } }, { onSuccess: () => {
      const seconds = current.plannedRestSeconds ?? 60;
      if (seconds <= 0) {
        if (isLastSet) {
          updateExercise.mutate({ exerciseId: current.id, values: { status: "completed", painAfter: painBefore } }, {
            onSuccess: () => toast.success("Etapa concluída. Próximo desafio liberado!"),
          });
        }
        return;
      }
      restOriginExerciseIdRef.current = current.id;
      restoreAfterAdvanceRef.current = isLastSet;
      setRestRemaining(seconds);
      setRestTotal(seconds);
      setFinishExerciseAfterRest(isLastSet);
      setTimerPaused(false);
    } });
  };

  const skipCurrent = () => {
    if (!current) return;
    updateExercise.mutate({ exerciseId: current.id, values: { status: "skipped", skipReason, skipNotes } }, { onSuccess: () => { setCannotDialogOpen(false); toast("Exercício pulado com motivo registrado."); } });
  };

  const alternatives = useMemo(() => {
    if (!current || !data?.session) return [];
    let equipment: string[] = [];
    try { equipment = JSON.parse(data.session.equipmentNotes ?? "[]"); } catch { equipment = []; }
    return exerciseLibrary.filter(item => item.key !== current.exerciseKey && item.category === currentDefinition?.category && item.locations.includes(data.session.location) && (Math.max(data.session.shoulderPainLeftBefore ?? 0, data.session.shoulderPainRightBefore ?? 0) < 3 || item.shoulderDemand === "low")).slice(0, 8).map(item => ({ ...item, availableHint: equipment.length ? item.equipment : "alternativa" }));
  }, [current, currentDefinition?.category, data?.session]);

  const substituteCurrent = () => {
    if (!current) return;
    const replacement = alternatives.find(item => item.key === replacementKey);
    if (!replacement) return;
    replaceExercise.mutate({ sessionId, originalWorkoutExerciseId: current.id, reason: skipReason === "other" ? "preference" : skipReason, notes: skipNotes,
      replacement: { exerciseKey: replacement.key, name: replacement.name, muscleGroup: replacement.muscleGroup, equipment: replacement.equipment, videoUrl: replacement.videoUrl, position: current.position, plannedSets: replacement.sets, plannedReps: replacement.reps, plannedRestSeconds: replacement.restSeconds, metricType: replacement.metricType, },
      sets: Array.from({ length: replacement.sets }, (_, index) => ({ setNumber: index + 1, plannedReps: Number(replacement.reps.match(/\d+/)?.[0] ?? 0) || null })),
    });
  };

  if (workout.error && !data) return <Card><CardContent><p role="alert">{workout.error.message}</p></CardContent></Card>;
  if (!data) return <Card><CardContent className="h-72 animate-pulse bg-muted" /></Card>;

  if (!current) return <Card className="shadow-soft"><CardContent className="flex min-h-80 flex-col items-center justify-center p-8 text-center"><Trophy className="mb-4 h-14 w-14 text-primary" /><h2 className="text-3xl font-extrabold">Treino finalizado</h2><p className="mt-2 text-muted-foreground">{xp} XP conquistados nesta sessão.</p>{completed > 0 && !allDone && <div className="mt-6 w-full max-w-md text-left"><Label htmlFor="fim-tags" className="mb-2">Como foi este treino? Adicione tags</Label><TagInput id="fim-tags" tags={data.session.tags} known={known} placeholder="Digite e aperte Enter" disabled={updateSession.isPending} onChange={tags => updateSession.mutate({ sessionId, values: { tags } })} /></div>}{allDone && updateSession.isError ? <Button data-workout-finished-action className="mt-6" onClick={finishSession}>Tentar salvar de novo</Button> : <Button data-tour="treino-novo" data-workout-finished-action className="mt-6" disabled={allDone} onClick={onFinish}>Criar próximo treino</Button>}</CardContent></Card>;

  return <div className="space-y-5">
    <Card data-tour="treino-placar" className="dark border-0 bg-brand-plum text-white shadow-soft">
      <CardContent className="grid gap-5 p-6 md:grid-cols-[1fr_auto] md:items-center">
        <div><div className="mb-2 flex flex-wrap items-center gap-2"><Badge className="bg-brand-yellow text-brand-ink">Em execução</Badge><Badge variant="outline" className="border-white/20 text-white">{locationLabels[data.session.location]}</Badge></div><h2 className="text-3xl font-extrabold">{data.session.title}</h2><p className="mt-2 text-white/65">{data.session.focus}</p><Progress className="mt-5 h-2 bg-white/10" value={progress} /></div>
        <div className="grid grid-cols-2 gap-3 text-center"><div className="rounded-2xl bg-white/8 p-4"><Flame className="mx-auto h-5 w-5 text-highlight" /><p className="mt-2  text-2xl font-bold">{xp}</p><p className="text-xs text-white/55">XP</p></div><div className="rounded-2xl bg-white/8 p-4"><Trophy className="mx-auto h-5 w-5 text-highlight" /><p className="mt-2  text-2xl font-bold">{completed}/{actionable.length}</p><p className="text-xs text-white/55">exercícios</p></div></div>
      </CardContent>
    </Card>

    <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
      <Card className="shadow-soft"><CardHeader><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="eyebrow">Próximo desafio</p><CardTitle className="text-3xl">{current.name}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{current.muscleGroup} · {current.equipment}</p></div><Badge variant="secondary">{current.sets.filter(set => set.completed).length}/{current.sets.length} séries</Badge></div></CardHeader><CardContent className="space-y-5">
        {current.status !== "active" ? <div data-tour="treino-pergunta" className="rounded-3xl bg-muted/55 p-5"><div className="mb-4 flex items-center gap-3"><ShieldAlert className="h-6 w-6 text-primary" /><div><h3 className="text-xl font-bold">Você pode fazer este exercício agora?</h3><p className="text-sm text-muted-foreground">Confirme equipamento, energia e condição dos ombros.</p></div></div><div className="mb-4"><div className="mb-2 flex justify-between text-sm"><span>Dor atual relacionada ao movimento</span><strong>{painBefore}/10</strong></div><Slider aria-label="Dor atual relacionada ao movimento" aria-valuetext={`${painBefore} de 10`} value={[painBefore]} onValueChange={value => setPainBefore(value[0] ?? 0)} max={10} step={1} /></div><div className="grid gap-3 sm:grid-cols-2"><Button data-tour="treino-sim" data-workout-primary-action size="lg" onClick={beginExercise} disabled={painBefore>= 6}><Check className="h-4 w-4" /> Sim, iniciar</Button><Button data-tour="treino-nao" size="lg" variant="outline" onClick={() => setCannotDialogOpen(true)}><RefreshCw className="h-4 w-4" /> Não posso agora</Button></div>{painBefore>= 6 && <Alert variant="destructive" className="mt-4"><AlertTriangle className="h-4 w-4" /><AlertTitle>Não force</AlertTitle><AlertDescription>Dor 6/10 ou maior bloqueia o exercício. Registre o motivo e encerre ou substitua.</AlertDescription></Alert>}</div> : <>
          <div data-tour="treino-serie" className="grid gap-4 rounded-3xl bg-primary/6 p-5 sm:grid-cols-[auto_1fr]"><div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><span className="text-xl font-bold">{currentSet?.setNumber ?? current.sets.length}</span></div><div><p className="text-sm font-semibold text-primary">Série atual</p><p className="text-2xl font-extrabold">{current.plannedReps || currentDefinition?.reps}</p><p className="text-sm text-muted-foreground">Descanso programado: {current.plannedRestSeconds}s</p></div></div>
          <div data-tour="treino-campos" className="grid gap-3 sm:grid-cols-2">
            {current.metricType === "weight_reps" && <><div><Label htmlFor="set-weight">Peso usado (kg)</Label><Input id="set-weight" inputMode="decimal" value={weight} onChange={event => setWeight(event.target.value)} placeholder="Ex.: 20" /></div><div><Label htmlFor="set-reps">Repetições feitas</Label><Input id="set-reps" inputMode="numeric" value={reps} onChange={event => setReps(event.target.value)} placeholder={String(currentSet?.plannedReps ?? "")} /></div></>}
            {current.metricType === "bodyweight_reps" && <div><Label htmlFor="set-reps-body">Repetições feitas</Label><Input id="set-reps-body" inputMode="numeric" value={reps} onChange={event => setReps(event.target.value)} placeholder={String(currentSet?.plannedReps ?? "")} /></div>}
            {current.metricType === "duration" && <div><Label htmlFor="set-duration">Duração (segundos)</Label><Input id="set-duration" inputMode="numeric" value={durationSeconds} onChange={event => setDurationSeconds(event.target.value)} placeholder="Ex.: 360" /></div>}
            {current.metricType === "distance" && <div><Label htmlFor="set-distance">Distância (metros)</Label><Input id="set-distance" inputMode="numeric" value={distance} onChange={event => setDistance(event.target.value)} placeholder="Ex.: 1000" /></div>}
            {current.metricType === "mobility" && <div><Label htmlFor="set-reps-mobility">Repetições controladas</Label><Input id="set-reps-mobility" inputMode="numeric" value={reps} onChange={event => setReps(event.target.value)} placeholder={String(currentSet?.plannedReps ?? "")} /></div>}
          </div>
          <div data-tour="treino-esforco"><div className="mb-2 flex justify-between text-sm"><Label>Esforço percebido (RPE)</Label><strong>{rpe}/10</strong></div><Slider aria-label="Esforço percebido, RPE" aria-valuetext={`${rpe} de 10`} value={[rpe]} onValueChange={value => setRpe(value[0] ?? 6)} min={1} max={10} step={1} /></div>
          <Button data-tour="treino-concluir-serie" data-workout-rest-trigger className="w-full" size="lg" onClick={completeSetAndRest} disabled={!currentSet || updateSet.isPending}><Clock3 className="h-4 w-4" /> Concluir série e iniciar descanso</Button>
        </>}
      </CardContent></Card>

      <div className="space-y-4">
        <Card data-tour="treino-como" className="shadow-soft"><CardHeader><CardTitle className="text-xl">Como executar</CardTitle></CardHeader><CardContent className="space-y-4">{(currentDefinition?.instructions ?? ["Use movimento controlado e peça orientação ao profissional da academia."]).map((item, index) => <div key={item} className="flex gap-3 text-sm"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span><p>{item}</p></div>)}<Alert><ShieldAlert className="h-4 w-4" /><AlertTitle>Segurança</AlertTitle><AlertDescription>{currentDefinition?.safety ?? "Não prenda a respiração e pare diante de dor aguda."}</AlertDescription></Alert><Button asChild variant="outline" className="w-full"><a href={current.videoUrl ?? currentDefinition?.videoUrl} target="_blank" rel="noreferrer"><Video className="h-4 w-4" /> Abrir vídeo demonstrativo <ExternalLink className="h-3 w-3" /></a></Button><Button data-tour="treino-sintoma" variant="ghost" className="w-full text-destructive" onClick={() => setSymptomDialogOpen(true)}><AlertTriangle className="h-4 w-4" /> Registrar sintoma</Button></CardContent></Card>
        <Card data-tour="treino-fila"><CardHeader><CardTitle className="text-lg">Fila do treino</CardTitle></CardHeader><CardContent className="space-y-2">{exercises.filter(item => item.status !== "skipped").map((item, index) => <div key={item.id} className={`flex items-center gap-3 rounded-xl p-3 text-sm ${item.id === current.id ? "bg-primary/8" : "bg-muted/45"}`}><div className={`flex h-7 w-7 items-center justify-center rounded-lg ${item.status === "completed" ? "bg-primary text-primary-foreground" : "bg-background"}`}>{item.status === "completed" ? <Check className="h-4 w-4" /> : index + 1}</div><span className="flex-1 font-medium">{item.name}</span></div>)}</CardContent></Card>
        <Card data-tour="treino-relogio"><CardHeader><div className="flex items-center gap-2"><Watch className="h-5 w-5 text-primary" /><CardTitle className="text-lg">Dados do Apple Watch</CardTitle></div></CardHeader><CardContent className="space-y-3"><div><Label htmlFor="workout-calories">Calorias ativas</Label><Input id="workout-calories" inputMode="decimal" value={activeCalories} onChange={event => setActiveCalories(event.target.value)} placeholder="kcal" /></div><div className="grid grid-cols-2 gap-3"><div><Label htmlFor="workout-avg-hr">FC média</Label><Input id="workout-avg-hr" inputMode="numeric" value={averageHeartRate} onChange={event => setAverageHeartRate(event.target.value)} placeholder="bpm" /></div><div><Label htmlFor="workout-max-hr">FC máxima</Label><Input id="workout-max-hr" inputMode="numeric" value={maxHeartRate} onChange={event => setMaxHeartRate(event.target.value)} placeholder="bpm" /></div></div><Button variant="outline" className="w-full" disabled={!activeCalories && !averageHeartRate && !maxHeartRate} onClick={() => updateSession.mutate({ sessionId, values: { activeCalories: activeCalories ? Number(activeCalories) : null, averageHeartRate: averageHeartRate ? Number(averageHeartRate) : null, maxHeartRate: maxHeartRate ? Number(maxHeartRate) : null } }, { onSuccess: () => toast.success("Dados do Apple Watch salvos no treino.") })}><HeartPulse className="h-4 w-4" /> Salvar métricas</Button><p className="text-xs leading-relaxed text-muted-foreground">Use os valores exibidos no resumo do treino. Calorias do relógio são estimativas, úteis para tendência.</p></CardContent></Card>
      </div>
    </div>

    <Dialog open={cannotDialogOpen} onOpenChange={setCannotDialogOpen}><DialogContent guide="treino-nao-posso"><DialogHeader><DialogTitle>Por que não é possível agora?</DialogTitle></DialogHeader><div className="space-y-4"><div data-tour="pular-motivo"><Label>Motivo</Label><Select value={skipReason} onValueChange={value => setSkipReason(value as SkipReason)}><SelectTrigger aria-label="Motivo para não realizar o exercício"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(skipLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div><div><Label htmlFor="skip-notes">Detalhes opcionais</Label><Textarea id="skip-notes" value={skipNotes} onChange={event => setSkipNotes(event.target.value)} placeholder="Ex.: máquina ocupada ou dor ao elevar o braço" /></div><div data-tour="pular-troca"><Label>Substituição sugerida</Label><Select value={replacementKey} onValueChange={setReplacementKey}><SelectTrigger aria-label="Substituição sugerida"><SelectValue placeholder="Escolha uma alternativa" /></SelectTrigger><SelectContent>{alternatives.map(item => <SelectItem key={item.key} value={item.key}>{item.name} · {item.equipment}</SelectItem>)}</SelectContent></Select></div><div data-tour="pular-botoes" className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={skipCurrent}><SkipForward className="h-4 w-4" /> Apenas pular</Button><Button disabled={!replacementKey} onClick={substituteCurrent}><RefreshCw className="h-4 w-4" /> Substituir</Button></div></div></DialogContent></Dialog>

    <Dialog open={symptomDialogOpen} onOpenChange={setSymptomDialogOpen}><DialogContent guide="treino-sintoma-form"><DialogHeader><DialogTitle>Registrar sintoma durante o treino</DialogTitle></DialogHeader><div className="space-y-4"><div data-tour="sintoma-tipo"><Label>Sintoma</Label><Select value={symptom} onValueChange={value => setSymptom(value as Symptom)}><SelectTrigger aria-label="Sintoma durante o treino"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="shoulder_pain">Dor no ombro</SelectItem><SelectItem value="joint_pain">Dor articular</SelectItem><SelectItem value="dizziness">Tontura</SelectItem><SelectItem value="nausea">Náusea</SelectItem><SelectItem value="unusual_shortness_of_breath">Falta de ar incomum</SelectItem><SelectItem value="chest_discomfort">Desconforto no peito</SelectItem><SelectItem value="palpitations">Palpitações</SelectItem><SelectItem value="weakness">Fraqueza</SelectItem><SelectItem value="hypoglycemia_signs">Sinais de hipoglicemia</SelectItem><SelectItem value="other">Outro</SelectItem></SelectContent></Select></div><div data-tour="sintoma-forca"><div className="mb-2 flex justify-between"><Label>Intensidade</Label><strong>{symptomIntensity}/10</strong></div><Slider aria-label="Intensidade do sintoma" aria-valuetext={`${symptomIntensity} de 10`} value={[symptomIntensity]} onValueChange={value => setSymptomIntensity(value[0] ?? 0)} max={10} step={1} /></div><Textarea aria-label="Descrição do sintoma" value={symptomNotes} onChange={event => setSymptomNotes(event.target.value)} placeholder="O que você sentiu?" /><Alert variant="destructive"><ShieldAlert className="h-4 w-4" /><AlertTitle>Sinais de alerta</AlertTitle><AlertDescription>Desconforto no peito, desmaio, falta de ar intensa ou sintomas neurológicos exigem interrupção e avaliação imediata.</AlertDescription></Alert><Button data-tour="salvar" className="w-full" onClick={() => addSymptom.mutate({ sessionId, exerciseId: current.id, recordedAt: Date.now(), symptom, intensity: symptomIntensity, actionTaken: symptomIntensity>= 6 ? "ended_exercise" : "monitored", notes: symptomNotes || null })}>Salvar sintoma</Button></div></DialogContent></Dialog>

    {restTotal> 0 && <div ref={restDialogRef} tabIndex={-1} data-guide="treino-descanso" className="dark fixed inset-0 z-[100] flex items-center justify-center bg-brand-ink/95 p-5 text-white outline-none backdrop-blur-xl" role="dialog" aria-modal="true" aria-label="Timer de descanso"><div className="w-full max-w-xl text-center"><div className="mx-auto mb-7 flex h-20 w-20 items-center justify-center rounded-[2rem] bg-brand-yellow text-brand-ink"><Clock3 className="h-9 w-9" /></div><p className="text-sm font-extrabold uppercase tracking-[0.25em] text-highlight">Recupere e volte forte</p><p data-tour="descanso-tempo" className="mt-3  text-[7rem] font-extrabold leading-none tabular-nums sm:text-[9rem]" role="timer" aria-live="off" aria-atomic="true">{Math.floor(restRemaining / 60)}:{String(restRemaining % 60).padStart(2, "0")}</p><span className="sr-only" aria-live="assertive">{restRemaining === 10 ? "Dez segundos para recomeçar." : restRemaining === 3 ? "Três segundos para recomeçar." : ""}</span><Progress value={restTotal ? ((restTotal - restRemaining) / restTotal) * 100 : 0} className="mx-auto mt-8 h-3 max-w-md bg-white/10" /><div data-tour="descanso-botoes" className="mt-8 flex flex-wrap justify-center gap-3"><Button size="lg" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" onClick={() => setTimerPaused(value => !value)}>{timerPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{timerPaused ? "Continuar" : "Pausar"}</Button><Button size="lg" variant="outline" className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white" onClick={() => { setRestRemaining(0); }}><SkipForward className="h-4 w-4" /> Encerrar descanso</Button><Button size="lg" className="bg-brand-yellow text-brand-ink hover:bg-brand-yellow/85" onClick={() => setRestRemaining(value => value + 15)}><RotateCcw className="h-4 w-4" /> +15s</Button></div><p className="mt-7 text-sm text-white/55">O aviso toca com a tela ligada e vibra no Android.</p><button type="button" onClick={review} className="mt-3 min-h-11 text-sm text-white/70 underline underline-offset-4">Como usar</button></div></div>}
  </div>;
}
