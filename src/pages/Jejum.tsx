import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { evaluateFastingSafety, fastingProtocols, formatFastingTime, type FastingGoal, type FastingProtocol } from "@shared/fasting";
import { AlertTriangle, Clock3, Droplets, History, LockKeyhole, Play, ShieldCheck, Square, Utensils } from "lucide-react";
import { notify } from "@/lib/notify";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

export default function Jejum() {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const fasts = api.fasting.list.useQuery({ profileId, limit: 30 }, { enabled: !!activeProfile, refetchInterval: 60_000 });
  const workouts = api.workouts.list.useQuery({ profileId, limit: 100 }, { enabled: !!activeProfile });
  const measurements = api.measurements.list.useQuery({ profileId, limit: 100 }, { enabled: !!activeProfile });
  const activeFast = fasts.data?.find(item => item.status === "active");
  const closingRef = useRef(0);
  const [now, setNow] = useState(Date.now());
  const [protocol, setProtocol] = useState<FastingProtocol>("14_10");
  const [goal, setGoal] = useState<FastingGoal>("adaptation");
  const [customHours, setCustomHours] = useState(14);
  const [preGlucose, setPreGlucose] = useState("");
  const [medicationReviewed, setMedicationReviewed] = useState(false);
  const [hasSymptoms, setHasSymptoms] = useState(false);
  const [intenseTraining, setIntenseTraining] = useState(false);
  const [endDialog, setEndDialog] = useState(false);
  const [endReason, setEndReason] = useState("");
  const [endGlucose, setEndGlucose] = useState("");
  const [endSymptoms, setEndSymptoms] = useState("");

  const selected = fastingProtocols.find(item => item.id === protocol)!;
  const plannedHours = protocol === "custom" ? customHours : selected.hours!;
  const safety = useMemo(() => evaluateFastingSafety({ protocol, plannedHours, hasDiabetes: activeProfile?.hasDiabetes ?? false, hasHypertension: activeProfile?.hasHypertension ?? false, professionalClearance: activeProfile?.fastingProfessionalClearance ?? false, medicationReviewed, preGlucoseMgDl: preGlucose ? Number(preGlucose) : null, hasSymptoms, intenseTrainingPlanned: intenseTraining }), [activeProfile, hasSymptoms, intenseTraining, medicationReviewed, plannedHours, preGlucose, protocol]);
  const start = api.fasting.start.useMutation({ onSuccess: () => { toast.success("Jejum iniciado. O timer continuará pelo horário planejado."); }, onError: error => toast.error(error.message) });
  const update = api.fasting.update.useMutation({ onError: error => toast.error(error.message) });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (activeFast && now>= activeFast.plannedEndAt && closingRef.current !== activeFast.id) {
      closingRef.current = activeFast.id;
      update.mutate({ fastId: activeFast.id, values: { status: "completed", endedAt: activeFast.plannedEndAt, endReason: "Tempo planejado concluído" } }, { onSuccess: () => {
        if (navigator.vibrate) navigator.vibrate([300, 150, 600]);
        if ("speechSynthesis" in window) { const voice = new SpeechSynthesisUtterance("Jejum concluído. Hora de encerrar com uma refeição planejada."); voice.lang = "pt-BR"; window.speechSynthesis.speak(voice); }
        void notify("Jejum concluído. Hora de uma refeição planejada.");
        toast.success("Jejum concluído. Faça uma refeição planejada, sem compensação.");
      } });
    }
  }, [activeFast, now, update]);

  const begin = () => {
    if (!activeProfile || !safety.allowed) return;
    const startedAt = Date.now();
    start.mutate({ profileId: activeProfile.id, protocol, goal, plannedHours, startedAt, plannedEndAt: startedAt + plannedHours * 3_600_000, preGlucoseMgDl: preGlucose ? Number(preGlucose) : null, trainedDuringFast: intenseTraining, notes: medicationReviewed ? "Medicação declarada como revisada antes do início." : null });
  };

  if (!activeProfile) return null;

  if (activeFast) {
    const total = activeFast.plannedEndAt - activeFast.startedAt;
    const remaining = Math.max(0, activeFast.plannedEndAt - now);
    const progress = Math.min(100, Math.max(0, ((now - activeFast.startedAt) / total) * 100));
    return <div className="page-container space-y-6">
      <Card data-tour="jejum-tempo" className="overflow-hidden dark border-0 bg-brand-plum text-white shadow-soft"><CardContent className="relative p-7 sm:p-10"><div className="absolute right-[-5rem] top-[-7rem] h-72 w-72 rounded-full border border-lime-300/15" /><div className="relative z-10"><div className="mb-6 flex flex-wrap items-center justify-between gap-3"><Badge className="bg-brand-yellow text-brand-ink">Jejum em andamento</Badge><span className="text-sm text-white/60">Final previsto: {new Date(activeFast.plannedEndAt).toLocaleString("pt-BR")}</span></div><p className="text-sm font-bold uppercase tracking-[0.2em] text-highlight">Tempo restante</p><p className="mt-2  text-6xl font-extrabold tabular-nums sm:text-8xl" role="timer" aria-live="off" aria-atomic="true">{formatFastingTime(remaining)}</p><Progress value={progress} className="mt-8 h-3 bg-white/10" /><div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/60"><span>Protocolo: {activeFast.protocol.replace("_", ":")}</span><span>Concluído: {Math.round(progress)}%</span><span>Água: {activeFast.waterMl} ml</span></div></div></CardContent></Card>
      <div className="grid gap-5 lg:grid-cols-3"><Card data-tour="jejum-agua" className="shadow-soft"><CardHeader><Droplets className="h-6 w-6 text-primary" /><CardTitle>Hidratação</CardTitle></CardHeader><CardContent><p className="mb-4 text-sm text-muted-foreground">Registre água durante o jejum. Não concentre toda a hidratação no fim.</p><Button data-tour="jejum-copo" className="w-full" variant="outline" onClick={() => update.mutate({ fastId: activeFast.id, values: { waterMl: activeFast.waterMl + 250 } })}><Droplets className="h-4 w-4" /> +250 ml</Button></CardContent></Card><Card className="shadow-soft"><CardHeader><ShieldCheck className="h-6 w-6 text-primary" /><CardTitle>O que observar</CardTitle></CardHeader><CardContent><p className="text-sm leading-relaxed text-muted-foreground">Interrompa diante de tremor, confusão, tontura, fraqueza, suor frio, alteração visual ou mal-estar. Confira glicemia quando possível.</p></CardContent></Card><Card className="shadow-soft"><CardHeader><Utensils className="h-6 w-6 text-highlight" /><CardTitle>Ao encerrar</CardTitle></CardHeader><CardContent><p className="mb-3 text-sm leading-relaxed text-muted-foreground">Prefira a refeição planejada pela nutricionista; evite compensar o período com excesso.</p><p className="mb-4 rounded-xl bg-brand-yellow/10 p-3 text-xs leading-relaxed text-highlight"><strong>Jejum não tem pausa:</strong> se consumir calorias, encerre a sessão. Pausar um cronômetro criaria um registro clínico enganoso.</p><Button data-tour="jejum-encerrar" className="w-full" variant="destructive" onClick={() => setEndDialog(true)}><Square className="h-4 w-4" /> Encerrar agora</Button></CardContent></Card></div>
      <Dialog open={endDialog} onOpenChange={setEndDialog}><DialogContent guide="jejum-encerrar-form"><DialogHeader><DialogTitle>Encerrar o jejum</DialogTitle></DialogHeader><div className="space-y-4"><div><Label htmlFor="end-reason">Motivo</Label><Textarea id="end-reason" value={endReason} onChange={event => setEndReason(event.target.value)} placeholder="Concluído, fome, compromisso ou sintoma" /></div><div><Label htmlFor="end-glucose">Glicemia ao encerrar</Label><Input id="end-glucose" inputMode="decimal" value={endGlucose} onChange={event => setEndGlucose(event.target.value)} placeholder="mg/dL" /></div><div><Label htmlFor="end-symptoms">Sintomas</Label><Textarea id="end-symptoms" value={endSymptoms} onChange={event => setEndSymptoms(event.target.value)} placeholder="Nenhum ou descreva o que sentiu" /></div><Button data-tour="salvar" className="w-full" onClick={() => update.mutate({ fastId: activeFast.id, values: { status: now>= activeFast.plannedEndAt ? "completed" : "ended_early", endedAt: Date.now(), endReason: endReason || "Encerrado pelo usuário", endGlucoseMgDl: endGlucose ? Number(endGlucose) : null, symptoms: endSymptoms || null } }, { onSuccess: () => { setEndDialog(false); toast.success("Jejum encerrado e registrado."); } })}>Confirmar encerramento</Button></div></DialogContent></Dialog>
    </div>;
  }

  return <div className="page-container space-y-7">
    <div><p className="eyebrow">Jejum intermitente</p><h2 className="text-3xl font-extrabold">Escolha o protocolo pela segurança, não pela pressa</h2><p className="mt-2 max-w-3xl text-muted-foreground">O melhor protocolo é o que respeita sua medicação, glicemia, rotina e plano alimentar. Mais horas não significam automaticamente mais benefício.</p></div>
    <div data-tour="jejum-protocolos" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{fastingProtocols.map(item => { const locked = (item.hours ?? customHours)> 14 && activeProfile.hasDiabetes && !activeProfile.fastingProfessionalClearance; return <button key={item.id} type="button" aria-pressed={protocol === item.id} aria-label={`Selecionar protocolo ${item.title}${locked ? ", exige liberação profissional" : ""}`} onClick={() => setProtocol(item.id)} className={`relative rounded-3xl border p-5 text-left transition ${protocol === item.id ? "border-primary bg-primary/7 ring-2 ring-primary/15" : "bg-card hover:-translate-y-0.5 hover:shadow-md"}`}><div className="mb-5 flex items-center justify-between"><span className="text-2xl font-extrabold">{item.title}</span>{locked ? <LockKeyhole className="h-4 w-4 text-highlight" /> : <Clock3 className="h-4 w-4 text-primary" />}</div><Badge variant="secondary">{item.level}</Badge><p className="mt-4 text-sm font-semibold">{item.objective}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{item.guidance}</p></button>; })}</div>
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]"><Card className="shadow-soft"><CardHeader><CardTitle>Configurar e verificar</CardTitle></CardHeader><CardContent className="space-y-5">{protocol === "custom" && <div><Label htmlFor="custom-hours">Duração personalizada: {customHours}h</Label><Input id="custom-hours" className="mt-2" type="number" min={8} max={24} value={customHours} onChange={event => setCustomHours(Math.min(24, Math.max(8, Number(event.target.value))))} /></div>}<div><Label>Objetivo</Label><Select value={goal} onValueChange={value => setGoal(value as FastingGoal)}><SelectTrigger aria-label="Objetivo do jejum"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="adaptation">Adaptação gradual</SelectItem><SelectItem value="weight_loss">Apoio ao emagrecimento</SelectItem><SelectItem value="glycemic_routine">Organizar rotina glicêmica</SelectItem><SelectItem value="discipline">Disciplina de horários</SelectItem><SelectItem value="custom">Objetivo personalizado</SelectItem></SelectContent></Select></div><div><Label htmlFor="fast-glucose">Glicemia antes de iniciar</Label><Input id="fast-glucose" inputMode="decimal" value={preGlucose} onChange={event => setPreGlucose(event.target.value)} placeholder="mg/dL" /></div><div data-tour="jejum-perguntas" className="space-y-5"><label className="flex items-start gap-3 rounded-2xl border p-4"><Checkbox checked={medicationReviewed} onCheckedChange={value => setMedicationReviewed(value === true)} /><span className="text-sm"><strong>Revisei este plano com quem acompanha minha saúde</strong><br /><span className="text-muted-foreground">Não vou atrasar, pular ou ajustar medicamento por conta própria.</span></span></label><label className="flex items-start gap-3 rounded-2xl border p-4"><Checkbox checked={hasSymptoms} onCheckedChange={value => setHasSymptoms(value === true)} /><span className="text-sm"><strong>Estou com sintomas agora</strong><br /><span className="text-muted-foreground">Tontura, tremor, fraqueza, suor frio, confusão ou alteração visual.</span></span></label></div><div className="flex items-center justify-between rounded-2xl border p-4"><div><p className="text-sm font-semibold">Treino intenso durante o jejum</p><p className="text-xs text-muted-foreground">O sistema recomendará reduzir intensidade.</p></div><Switch aria-label="Treino intenso durante o jejum" checked={intenseTraining} onCheckedChange={setIntenseTraining} /></div><Button data-tour="jejum-iniciar" size="lg" className="w-full" disabled={!safety.allowed || start.isPending} onClick={begin}><Play className="h-4 w-4" /> Iniciar {protocol.replace("_", ":")}</Button></CardContent></Card>
      <div className="space-y-4"><div data-tour="jejum-avisos" className="space-y-4">{safety.blockers.map(item => <Alert key={item} variant="destructive"><AlertTriangle className="h-4 w-4" /><AlertTitle>Início bloqueado</AlertTitle><AlertDescription>{item}</AlertDescription></Alert>)}{safety.warnings.map(item => <Alert key={item}><ShieldCheck className="h-4 w-4" /><AlertTitle>Orientação importante</AlertTitle><AlertDescription>{item}</AlertDescription></Alert>)}</div><Card data-tour="jejum-historico"><CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5 text-primary" /> Histórico e contexto</CardTitle></CardHeader><CardContent className="space-y-3">{fasts.data?.length ? fasts.data.slice(0, 8).map(item => {
        const referenceAt = item.endedAt ?? item.plannedEndAt;
        const closestMeasurement = measurements.data?.filter(measurement => measurement.recordedAt <= referenceAt).sort((a, b) => b.recordedAt - a.recordedAt)[0];
        const relatedWorkouts = workouts.data?.filter(workout => workout.startedAt != null && workout.startedAt>= item.startedAt && workout.startedAt <= referenceAt).length ?? 0;
        const adherence = item.status === "completed" ? "Concluído" : item.status === "ended_early" ? "Encerrado antes" : item.status === "cancelled" ? "Cancelado" : "Ativo";
        return <div key={item.id} className="rounded-2xl bg-muted/45 p-4 text-sm"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{item.protocol.replace("_", ":")} · {item.plannedHours}h</p><p className="text-xs text-muted-foreground">{new Date(item.startedAt).toLocaleString("pt-BR")}</p></div><Badge variant={item.status === "completed" ? "default" : "secondary"}>{adherence}</Badge></div><div className="mt-3 grid grid-cols-2 gap-2 text-xs text-muted-foreground"><span>Glicemia: {item.preGlucoseMgDl ?? "—"} → {item.endGlucoseMgDl ?? "—"}</span><span>Peso próximo: {closestMeasurement?.weightKg ? `${closestMeasurement.weightKg} kg` : "—"}</span><span>Treinos no período: {relatedWorkouts}</span><span>Água: {item.waterMl} ml</span></div>{item.symptoms && <p className="mt-3 rounded-lg bg-destructive/8 p-2 text-xs text-destructive">Sintomas: {item.symptoms}</p>}</div>;
      }) : <p className="text-sm text-muted-foreground">Nenhum jejum registrado ainda.</p>}</CardContent></Card></div>
    </div>
  </div>;
}
