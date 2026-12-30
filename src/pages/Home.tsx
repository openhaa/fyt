import { axis, tooltipStyle } from "@/lib/chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { Activity, ArrowRight, Bell, ChefHat, Zap, Flame, HeartPulse, Scale, ShieldAlert, Syringe, TimerReset } from "lucide-react";
import { enableNotifications, notificationsOn, notificationsSupported, notify } from "@/lib/notify";
import { dueText, weekday } from "@/components/tratamento/shared";
import { localDateKey } from "@shared/dates";
import { nextDose } from "@shared/treatment";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Link } from "wouter";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function Home() {
  const { activeProfile } = useProfile();
  const base = useMemo(() => ({ profileId: activeProfile?.id ?? 0 }), [activeProfile?.id]);
  const workouts = api.workouts.list.useQuery({ ...base, limit: 30 }, { enabled: !!activeProfile });
  const fasts = api.fasting.list.useQuery({ ...base, limit: 8 }, { enabled: !!activeProfile });
  const measurements = api.measurements.list.useQuery({ ...base, limit: 30 }, { enabled: !!activeProfile });
  const activity = api.activity.list.useQuery({ ...base, limit: 30 }, { enabled: !!activeProfile });
  const goal = api.goals.latest.useQuery(base, { enabled: !!activeProfile });
  const dashboard = api.dashboard.summary.useQuery(base, { enabled: !!activeProfile });
  const doses = api.treatment.doses.list.useQuery(base, { enabled: !!activeProfile });
  const plan = api.treatment.plan.get.useQuery(base, { enabled: !!activeProfile });
  const next = plan.isLoading ? null : nextDose(doses.data ?? [], plan.data?.intervalDays ?? 7, Date.now());
  const [notificationsEnabled, setNotificationsEnabled] = useState(notificationsOn);

  const completedWorkouts = workouts.data?.filter(item => item.status === "completed").length ?? 0;
  const latestWeight = measurements.data?.[0]?.weightKg ?? activeProfile?.initialWeightKg ?? 0;
  const activeFast = fasts.data?.find(item => item.status === "active");
  const todayActivity = activity.data?.find(item => new Date(item.recordedAt).toDateString() === new Date().toDateString());
  const moveGoal = goal.data?.moveCalories ?? 350;
  const moveProgress = Math.min(100, Math.round(((todayActivity?.activeCalories ?? 0) / moveGoal) * 100));
  const lastWorkoutAt = workouts.data?.find(item => item.status === "completed")?.finishedAt ?? null;
  const daysSinceWorkout = lastWorkoutAt ? Math.floor((Date.now() - lastWorkoutAt) / 86_400_000) : null;
  const lastMeasurementAt = measurements.data?.[0]?.recordedAt ?? null;
  const reminders = [
    !todayActivity ? { title: "Dados de hoje ainda não registrados", description: "Importe ou lance os anéis, passos e frequência cardíaca do Apple Watch.", href: "/atividade" } : null,
    daysSinceWorkout == null || daysSinceWorkout>= 2 ? { title: "É hora de planejar o próximo treino", description: daysSinceWorkout == null ? "Nenhum treino concluído foi encontrado." : `Último treino concluído há ${daysSinceWorkout} dias.`, href: "/treino" } : null,
    !lastMeasurementAt || Date.now() - lastMeasurementAt>= 14 * 86_400_000 ? { title: "Atualize peso e medidas", description: "Uma coleta a cada 7–14 dias ajuda a enxergar tendência sem obsessão diária.", href: "/corpo" } : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);
  const weightChart = [...(measurements.data ?? [])].reverse().map(item => ({ date: new Date(item.recordedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), peso: item.weightKg }));
  const exerciseProgress = useMemo(() => {
    const grouped = new Map<string, { name: string; volume: number; bestWeight: number; completedSets: number }>();
    for (const workout of dashboard.data?.workouts ?? []) {
      for (const exercise of workout?.exercises ?? []) {
        const current = grouped.get(exercise.exerciseKey) ?? { name: exercise.name, volume: 0, bestWeight: 0, completedSets: 0 };
        for (const set of exercise.sets.filter(item => item.completed)) {
          const weight = Number(set.weightKg ?? 0);
          const repetitions = Number(set.completedReps ?? 0);
          current.volume += weight * repetitions;
          current.bestWeight = Math.max(current.bestWeight, weight);
          current.completedSets += 1;
        }
        grouped.set(exercise.exerciseKey, current);
      }
    }
    return Array.from(grouped.values()).sort((a, b) => b.volume - a.volume).slice(0, 6).map(item => ({ ...item, shortName: item.name.length> 18 ? `${item.name.slice(0, 18)}…` : item.name, volume: Math.round(item.volume) }));
  }, [dashboard.data?.workouts]);
  const caloriesChart = [...(dashboard.data?.activity ?? [])].reverse().slice(-14).map(item => ({ date: new Date(item.recordedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), calorias: Math.round(item.activeCalories ?? 0) }));
  const weeklyWorkoutGoal = goal.data?.weeklyWorkoutDays ?? 3;
  const weeklyConsistency = useMemo(() => {
    const startOfWeek = (date: Date) => {
      const copy = new Date(date);
      const day = (copy.getDay() + 6) % 7;
      copy.setHours(0, 0, 0, 0);
      copy.setDate(copy.getDate() - day);
      return copy;
    };
    const currentWeek = startOfWeek(new Date());
    return Array.from({ length: 6 }, (_, index) => {
      const start = new Date(currentWeek);
      start.setDate(start.getDate() - (5 - index) * 7);
      const end = new Date(start);
      end.setDate(end.getDate() + 7);
      const completed = (dashboard.data?.sessions ?? []).filter(item => item.status === "completed" && item.finishedAt != null && item.finishedAt>= start.getTime() && item.finishedAt < end.getTime()).length;
      return { week: start.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), treinos: completed, meta: weeklyWorkoutGoal };
    });
  }, [dashboard.data?.sessions, weeklyWorkoutGoal]);
  const activeDayStreak = useMemo(() => {
    const days = new Set((dashboard.data?.activity ?? []).map(item => localDateKey(new Date(item.recordedAt))));
    let streak = 0;
    const cursor = new Date();
    cursor.setHours(12, 0, 0, 0);
    if (!days.has(localDateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
    while (days.has(localDateKey(cursor))) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
    return streak;
  }, [dashboard.data?.activity]);
  const finishedSessions = (dashboard.data?.sessions ?? []).filter(item => item.status === "completed" || item.status === "cancelled");
  const workoutCompletionRate = finishedSessions.length ? Math.round((finishedSessions.filter(item => item.status === "completed").length / finishedSessions.length) * 100) : 0;
  const thisWeekWorkouts = weeklyConsistency.at(-1)?.treinos ?? 0;
  const turnOnNotifications = async () => {
    if (!(await enableNotifications())) { toast.error("Os alertas estão bloqueados neste aparelho. No iPhone, instale o fyt na tela de início primeiro."); return; }
    setNotificationsEnabled(true);
    await notify(reminders[0]?.title ?? "Alertas ativados neste aparelho.");
  };

  if (!activeProfile) return <div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>;

  return (
    <div className="page-container space-y-7">
      <section className="hero-panel dark">
        <div className="relative z-10 max-w-2xl">
          <h2 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">Seu próximo passo, sem exagero e sem improviso.</h2>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-white/72">Treino, alimentação, jejum e métricas em um só lugar.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-brand-yellow text-brand-ink hover:bg-brand-yellow/85"><Link data-tour="montar-treino" href="/treino">Montar treino <ArrowRight className="h-4 w-4" /></Link></Button>
            <Button asChild size="lg" variant="outline" className="border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white"><Link href="/corpo">Registrar medidas</Link></Button>
          </div>
        </div>
        <img src="/brand/fyt-emblema.webp" alt="" className="absolute right-8 top-1/2 hidden h-64 w-auto -translate-y-1/2 lg:block" />
      </section>

      {next && <Link href="/tratamento" className={`flex items-center gap-4 rounded-2xl border p-4 transition hover:border-primary ${next.daysLeft <= 0 ? "border-brand-yellow bg-brand-yellow/10" : "bg-card"}`}><Syringe aria-hidden className="h-6 w-6 shrink-0 text-highlight" /><span className="min-w-0 flex-1"><span className="block font-bold">{dueText(next)}</span><span className="block text-sm text-muted-foreground">{next.late ? "Veja o que fazer antes de aplicar." : weekday(next.dueAt)}</span></span><ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" /></Link>}

      <div data-tour="numeros" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard icon={Flame} label="Movimento hoje" value={`${Math.round(todayActivity?.activeCalories ?? 0)} kcal`} helper={`Meta ${moveGoal} kcal`} progress={moveProgress} color="yellow" />
        <MetricCard icon={Zap} label="Treinos recentes" value={`${completedWorkouts}`} helper="concluídos no histórico" color="violet" />
        <MetricCard icon={Scale} label="Peso mais recente" value={latestWeight ? `${latestWeight.toFixed(1)} kg` : "—"} helper="acompanhar tendência" color="yellow" />
        <MetricCard icon={TimerReset} label="Jejum" value={activeFast ? "Em andamento" : "Sem jejum ativo"} helper={activeFast ? "acompanhar timer" : "iniciar com segurança"} color="violet" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <Card className="shadow-soft">
          <CardHeader className="flex-row items-center justify-between space-y-0"><div><p className="eyebrow">Hoje</p><CardTitle className="text-2xl">Central de ação</CardTitle></div><Activity className="h-6 w-6 text-primary" /></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <QuickAction href="/treino" icon={Zap} title="Treino dinâmico" description="Escolha tempo, local e condição dos ombros." />
            <QuickAction href="/jejum" icon={TimerReset} title="Jejum monitorado" description="Protocolos, timer, sintomas e glicemia." />
            <QuickAction href="/atividade" icon={HeartPulse} title="Apple Watch" description="Registre anéis, frequência cardíaca e sono." />
            <QuickAction href="/marmitas" icon={ChefHat} title="Plano de marmitas" description="Receitas, compras e dicas de congelamento." />
          </CardContent>
        </Card>

        <Card className="shadow-soft">
          <CardHeader><div className="mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-yellow/15"><ShieldAlert className="h-5 w-5 text-highlight" /></div><CardTitle className="text-xl">Antes de começar</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed opacity-85">
            <p>O aplicativo oferece apoio informado, não diagnóstico ou prescrição. Confirme mudanças relevantes com médico, nutricionista ou fisioterapeuta.</p>
            <p>Interrompa o treino diante de dor no peito, tontura, falta de ar incomum, alteração visual, fraqueza súbita ou dor aguda.</p>
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-[0.75fr_1.25fr]">
        <Card data-tour="lembretes" className="shadow-soft"><CardHeader><div className="flex items-center justify-between"><div><p className="eyebrow">Lembretes internos</p><CardTitle className="text-2xl">Não deixe o registro escapar</CardTitle></div><Bell className="h-6 w-6 text-primary" /></div></CardHeader><CardContent className="space-y-3">{reminders.length ? reminders.map(item => <Alert key={item.title}><Bell className="h-4 w-4" /><AlertTitle>{item.title}</AlertTitle><AlertDescription>{item.description} <Link className="font-semibold text-primary" href={item.href}>Abrir</Link></AlertDescription></Alert>) : <p className="rounded-2xl bg-primary/7 p-4 text-sm">Tudo registrado por enquanto. Continue com consistência.</p>}{notificationsSupported() && <Button variant="outline" className="w-full" onClick={turnOnNotifications} disabled={notificationsEnabled}><Bell className="h-4 w-4" /> {notificationsEnabled ? "Alertas deste dispositivo ativados" : "Ativar alertas neste dispositivo"}</Button>}<p className="text-xs leading-relaxed text-muted-foreground">Os lembretes internos aparecem quando o aplicativo é aberto. Com o app fechado, só o lembrete da aplicação chega, e ele é ligado na tela Tratamento.</p></CardContent></Card>
        <Card className="shadow-soft"><CardHeader><CardTitle className="text-2xl">Tendência do peso</CardTitle></CardHeader><CardContent className="h-[300px]">{weightChart.length>= 2 ? <ResponsiveContainer width="100%" height="100%"><LineChart data={weightChart}><XAxis dataKey="date" {...axis} /><YAxis domain={["dataMin - 2", "dataMax + 2"]} tickFormatter={(value: number) => String(Math.round(value))} {...axis} /><Tooltip {...tooltipStyle} /><Line type="monotone" dataKey="peso" stroke="var(--chart-1)" strokeWidth={3} dot={false} /></LineChart></ResponsiveContainer> : <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Registre ao menos duas medições para visualizar a evolução.</div>}</CardContent></Card>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="shadow-soft"><CardHeader><div className="flex items-center justify-between"><div><p className="eyebrow">Evolução dos exercícios</p><CardTitle className="text-2xl">Volume e melhores cargas</CardTitle></div><Zap className="h-6 w-6 text-primary" /></div></CardHeader><CardContent>{exerciseProgress.length ? <div className="space-y-5"><div className="h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={exerciseProgress} layout="vertical"><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis type="number" {...axis} /><YAxis dataKey="shortName" type="category" width={120} {...axis} /><Tooltip {...tooltipStyle} /><Bar dataKey="volume" fill="var(--chart-1)" radius={[0, 7, 7, 0]} /></BarChart></ResponsiveContainer></div><div className="grid gap-2 sm:grid-cols-2">{exerciseProgress.map(item => <div key={item.name} className="rounded-xl bg-muted/45 p-3 text-sm"><p className="font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">Melhor carga: {item.bestWeight || "—"} kg · {item.completedSets} séries</p></div>)}</div></div> : <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">Conclua séries com carga para acompanhar volume e progressão.</div>}</CardContent></Card>
        <Card className="shadow-soft"><CardHeader><div className="flex items-center justify-between"><div><p className="eyebrow">Atividade</p><CardTitle className="text-2xl">Calorias e consistência</CardTitle></div><Flame className="h-6 w-6 text-highlight" /></div></CardHeader><CardContent>{caloriesChart.length ? <div className="space-y-5"><div className="h-[260px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={caloriesChart}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="date" {...axis} /><YAxis {...axis} /><Tooltip {...tooltipStyle} /><Bar dataKey="calorias" fill="var(--chart-2)" radius={[7, 7, 0, 0]} /></BarChart></ResponsiveContainer></div><div className="grid grid-cols-2 gap-3"><div className="rounded-2xl bg-muted/45 p-4"><p className="text-xs text-muted-foreground">Treinos concluídos</p><p className="text-2xl font-extrabold">{dashboard.data?.sessions.filter(item => item.status === "completed").length ?? 0}</p></div><div className="rounded-2xl bg-muted/45 p-4"><p className="text-xs text-muted-foreground">Calorias registradas</p><p className="text-2xl font-extrabold">{Math.round((dashboard.data?.activity ?? []).reduce((sum, item) => sum + (item.activeCalories ?? 0), 0))}</p></div></div></div> : <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">Registre atividades para visualizar calorias e consistência.</div>}</CardContent></Card>
      </div>
      <Card className="shadow-soft"><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="eyebrow">Consistência em seis semanas</p><CardTitle className="text-2xl">Ritmo sustentável</CardTitle></div><Badge variant="secondary">Meta: {weeklyWorkoutGoal} treinos/semana</Badge></div></CardHeader><CardContent className="grid gap-6 xl:grid-cols-[1fr_0.42fr]"><div className="h-[280px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={weeklyConsistency}><CartesianGrid strokeDasharray="3 3" opacity={0.2} /><XAxis dataKey="week" {...axis} /><YAxis allowDecimals={false} {...axis} /><Tooltip {...tooltipStyle} /><Bar dataKey="meta" fill="var(--input)" radius={[6, 6, 0, 0]} /><Bar dataKey="treinos" fill="var(--chart-1)" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div><div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1"><div className="rounded-2xl bg-muted/45 p-4"><p className="text-xs text-muted-foreground">Treinos nesta semana</p><p className="text-3xl font-extrabold">{thisWeekWorkouts}/{weeklyWorkoutGoal}</p></div><div className="rounded-2xl bg-muted/45 p-4"><p className="text-xs text-muted-foreground">Sequência de dias ativos</p><p className="text-3xl font-extrabold">{activeDayStreak}</p></div><div className="rounded-2xl bg-muted/45 p-4"><p className="text-xs text-muted-foreground">Taxa de conclusão</p><p className="text-3xl font-extrabold">{workoutCompletionRate}%</p></div></div></CardContent></Card>
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, helper, progress, color }: { icon: typeof Activity; label: string; value: string; helper: string; progress?: number; color: string }) {
  return <Card className="py-0 shadow-soft"><CardContent className="p-5"><div className={`metric-icon metric-${color}`}><Icon className="h-5 w-5" /></div><p className="mt-4 text-sm font-semibold text-muted-foreground">{label}</p><p className="mt-1  text-2xl font-extrabold tracking-tight">{value}</p>{typeof progress === "number" ? <Progress value={progress} className="mt-4 h-2" /> : <div className="mt-4 h-2 rounded-full bg-muted" />}<p className="mt-2 text-xs text-muted-foreground">{helper}</p></CardContent></Card>;
}

function QuickAction({ href, icon: Icon, title, description }: { href: string; icon: typeof Activity; title: string; description: string }) {
  return <Link href={href} className="group rounded-2xl bg-muted/55 p-4 transition hover:-translate-y-0.5 hover:bg-muted"><div className="mb-3 flex items-center justify-between"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-background text-primary shadow-sm"><Icon className="h-4 w-4" /></div><ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1" /></div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p></Link>;
}
