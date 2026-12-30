import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { axis, tooltipStyle } from "@/lib/chart";
import type { ActivityLog } from "@/lib/types";
import { formatHours, sleepByDay } from "@shared/sleep";
import { HeartPulse, Moon } from "lucide-react";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const stages = [
  { key: "core", label: "Leve", color: "var(--sleep-core)" },
  { key: "rem", label: "REM", color: "var(--sleep-rem)" },
  { key: "deep", label: "Profundo", color: "var(--sleep-deep)" },
  { key: "other", label: "Sem fases", color: "var(--sleep-other)" },
] as const;

const dayLabel = (date: string) => date.split("-").reverse().slice(0, 2).join("/");
const clock = (time: number) => new Date(time).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Coração e sono: o que o relógio registra sem ninguém digitar. */
export default function HealthSignals({ activity }: { activity: ActivityLog[] }) {
  const { activeProfile } = useProfile();
  const profileId = activeProfile?.id ?? 0;
  const sleep = api.sleep.list.useQuery({ profileId }, { enabled: !!activeProfile });
  const days = useMemo(() => sleepByDay(sleep.data ?? []).slice(-14), [sleep.data]);
  const heart = useMemo(() => activity.filter(item => item.restingHeartRate != null || item.hrvMs != null).slice(0, 30).reverse()
    .map(item => ({ date: new Date(item.recordedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }), repouso: item.restingHeartRate, vfc: item.hrvMs })), [activity]);
  const vo2 = activity.find(item => item.vo2Max != null);
  if (!days.length && !heart.length) return null;

  return <div data-tour="ativ-sinais" className="grid gap-6 xl:grid-cols-2">
    <Card className="shadow-soft"><CardHeader><CardTitle className="flex items-center gap-2"><HeartPulse className="h-5 w-5 text-primary" /> Coração</CardTitle></CardHeader><CardContent className="space-y-5">
      <Trend title="Frequência em repouso" unit="bpm" data={heart} dataKey="repouso" />
      <Trend title="Variabilidade (VFC)" unit="ms" data={heart} dataKey="vfc" />
      {vo2 && <p className="text-sm text-muted-foreground">VO₂ máx. mais recente: <strong className="text-foreground">{vo2.vo2Max!.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</strong> em {new Date(vo2.recordedAt).toLocaleDateString("pt-BR")}</p>}
    </CardContent></Card>
    <Card className="shadow-soft"><CardHeader><CardTitle className="flex items-center gap-2"><Moon className="h-5 w-5 text-primary" /> Sono</CardTitle><p className="text-sm text-muted-foreground">Soma de todos os trechos de cada dia, inclusive os cochilos.</p></CardHeader><CardContent className="space-y-4">
      {days.length ? <><div className="h-[230px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={days} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis dataKey="date" tickFormatter={dayLabel} {...axis} /><YAxis {...axis} allowDecimals={false} unit="h" /><Tooltip {...tooltipStyle} labelFormatter={dayLabel} formatter={(value: number, name: string) => [formatHours(value), name]} /><Legend iconType="circle" iconSize={8} formatter={value => <span className="text-xs text-muted-foreground">{value}</span>} />
        {stages.filter(stage => days.some(day => day[stage.key] > 0)).map(stage => <Bar key={stage.key} dataKey={stage.key} name={stage.label} stackId="sono" fill={stage.color} stroke="var(--card)" strokeWidth={2} maxBarSize={36} />)}
      </BarChart></ResponsiveContainer></div>
      <ul className="space-y-2">{[...days].reverse().slice(0, 5).map(day => <li key={day.date} className="flex items-center justify-between gap-3 rounded-xl bg-muted/45 p-3 text-sm"><div><p className="font-semibold">{dayLabel(day.date)}</p><p className="text-xs text-muted-foreground">{day.parts.map(part => `${clock(part.startedAt)} às ${clock(part.endedAt)}`).join(" · ")}</p></div><span className="shrink-0 font-bold">{formatHours(day.hours)}</span></li>)}</ul></>
        : <p className="text-sm text-muted-foreground">{sleep.isLoading ? "Carregando…" : "Sem sono registrado."}</p>}
    </CardContent></Card>
  </div>;
}

function Trend({ title, unit, data, dataKey }: { title: string; unit: string; data: { date: string }[]; dataKey: "repouso" | "vfc" }) {
  const last = [...(data as Record<string, unknown>[])].reverse().find(item => item[dataKey] != null)?.[dataKey] as number | undefined;
  if (last == null) return null;
  return <div><div className="flex items-baseline justify-between"><p className="text-sm text-muted-foreground">{title}</p><p className="text-xl font-extrabold">{Math.round(last)} <span className="text-xs font-normal text-muted-foreground">{unit}</span></p></div>
    <div className="h-[130px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}><CartesianGrid vertical={false} opacity={0.15} /><XAxis dataKey="date" {...axis} /><YAxis {...axis} domain={["dataMin - 4", "dataMax + 4"]} tickFormatter={(value: number) => String(Math.round(value))} /><Tooltip {...tooltipStyle} formatter={(value: number) => [`${Math.round(value)} ${unit}`, title]} /><Line dataKey={dataKey} type="linear" stroke="var(--chart-1)" strokeWidth={2} dot={{ r: 4, fill: "var(--chart-1)", strokeWidth: 0 }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} /></LineChart></ResponsiveContainer></div></div>;
}
