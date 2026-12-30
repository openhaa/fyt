import TagInput, { TagBadges, withPending } from "@/components/TagInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useProfile } from "@/contexts/ProfileContext";
import { activityName } from "@/lib/activityNames";
import { api } from "@/lib/api";
import { formatHours } from "@shared/sleep";
import { compareTag, guidedMetrics, hasTag, recordedMetrics, tagCounts, workoutTagIdeas, type MetricKey, type TaggedWorkout } from "@shared/tags";
import { Zap, Tags } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

/** Treinos guiados e do relógio na mesma forma, mais as tags já usadas em qualquer um deles. */
export function useTaggedWorkouts() {
  const { activeProfile } = useProfile(), profileId = activeProfile?.id ?? 0, enabled = { enabled: !!activeProfile };
  const guided = api.workouts.history.useQuery({ profileId }, enabled), recorded = api.recordedWorkouts.list.useQuery({ profileId }, enabled);
  return useMemo(() => {
    const workouts: TaggedWorkout[] = [
      ...(guided.data ?? []).map(({ session, exercises }) => ({
        id: session.id, source: "guided" as const, kind: session.title.split(" · ")[0], at: session.finishedAt ?? Date.parse(session.createdAt),
        tags: session.tags, metrics: guidedMetrics(session, exercises.flatMap(item => item.sets)),
      })),
      ...(recorded.data ?? []).map(item => ({ id: item.id, source: "recorded" as const, kind: activityName(item.activity), at: item.startedAt, tags: item.tags, metrics: recordedMetrics(item) })),
    ].sort((a, b) => b.at - a.at);
    const used = tagCounts(workouts).map(item => item.tag);
    return { workouts, used, known: [...used, ...workoutTagIdeas.filter(item => !hasTag(used, item))] };
  }, [guided.data, recorded.data]);
}

/** Tags de um treino já feito, com o botão para mudá-las. */
export function EditTags({ source, id, name, tags, known }: { source: TaggedWorkout["source"]; id: number; name: string; tags: string[]; known: string[] }) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const done = { onSuccess: () => { setDraft(null); toast.success("Tags salvas."); }, onError: (error: Error) => { toast.error(error.message); } };
  const guided = api.workouts.updateSession.useMutation(done), recorded = api.recordedWorkouts.setTags.useMutation(done);
  const save = (next: string[]) => source === "guided" ? guided.mutate({ sessionId: id, values: { tags: next } }) : recorded.mutate({ id, tags: next });
  const saving = guided.isPending || recorded.isPending;
  return <div className="mt-3 flex flex-wrap items-center gap-2"><TagBadges tags={tags} />
    <Button size="sm" variant="ghost" aria-label={`Editar tags: ${name}`} onClick={() => setDraft(tags)}><Tags className="h-4 w-4" /> {tags.length ? "Editar" : "Adicionar tags"}</Button>
    <Dialog open={draft !== null} onOpenChange={open => { if (!open) setDraft(null); }}><DialogContent guide="treino-tags"><DialogHeader><DialogTitle>Tags do treino</DialogTitle><DialogDescription>{name}</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (draft) save(withPending(event.currentTarget, draft, known)); }}><div><Label htmlFor="treino-tags" className="mb-2">Tags</Label><TagInput id="treino-tags" tags={draft ?? []} known={known} placeholder="Digite e aperte Enter" onChange={tags => setDraft(current => current && tags)} /></div><Button data-tour="salvar" type="submit" className="w-full" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</Button></form>
    </DialogContent></Dialog></div>;
}

const number = (digits: number, unit: string) => (value: number) => `${value.toLocaleString("pt-BR", { maximumFractionDigits: digits })}${unit}`;
const metrics: Record<MetricKey, { label: string; format: (value: number) => string }> = {
  minutes: { label: "Duração", format: value => formatHours(value / 60) },
  volumeKg: { label: "Carga total", format: number(0, " kg") },
  distanceKm: { label: "Distância", format: number(2, " km") },
  speedKmh: { label: "Velocidade", format: number(1, " km/h") },
  rpe: { label: "Esforço (RPE)", format: number(1, "/10") },
  calories: { label: "Calorias", format: number(0, " kcal") },
  averageHeartRate: { label: "FC média", format: number(0, " bpm") },
};

export function GuidedHistory({ workouts, known }: { workouts: TaggedWorkout[]; known: string[] }) {
  const shown = workouts.filter(item => item.source === "guided").slice(0, 10);
  if (!shown.length) return null;
  return <Card data-tour="treino-guiados" className="shadow-soft"><CardHeader><CardTitle className="flex items-center gap-2"><Zap className="h-5 w-5 text-primary" /> Treinos guiados concluídos</CardTitle></CardHeader>
    <CardContent><ul className="grid gap-3 lg:grid-cols-2">{shown.map(item => {
      const day = new Date(item.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      return <li key={item.id} className="rounded-xl bg-muted/45 p-4"><p className="font-semibold">{item.kind}</p><p className="text-xs text-muted-foreground">{day}</p>
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">{(["minutes", "volumeKg", "rpe", "calories", "averageHeartRate"] as const).map(key => item.metrics[key] != null && <div key={key}><dt className="text-xs text-muted-foreground">{metrics[key].label}</dt><dd className="font-bold">{metrics[key].format(item.metrics[key]!)}</dd></div>)}</dl>
        <EditTags source="guided" id={item.id} name={`${item.kind}, ${day}`} tags={item.tags} known={known} /></li>;
    })}</ul></CardContent></Card>;
}

const plural = (count: number) => `${count} ${count === 1 ? "treino" : "treinos"}`;

/** Médias com e sem a tag, sempre dentro de um mesmo tipo de treino. */
export function CompareTags({ workouts, used }: { workouts: TaggedWorkout[]; used: string[] }) {
  const [picked, setPicked] = useState<string | null>(null), [pickedKind, setPickedKind] = useState<string | null>(null);
  if (!workouts.length) return null;
  const tag = picked && hasTag(used, picked) ? picked : used[0];
  const count = new Map<string, number>();
  for (const item of workouts) if (tag && hasTag(item.tags, tag)) count.set(item.kind, (count.get(item.kind) ?? 0) + 1);
  const kinds = [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)! || a.localeCompare(b, "pt-BR"));
  const kind = pickedKind && kinds.includes(pickedKind) ? pickedKind : kinds[0];
  const same = workouts.filter(item => item.kind === kind), total = kind ? count.get(kind)! : 0, rest = same.length - total;
  return <Card data-tour="treino-comparar" className="shadow-soft"><CardHeader><CardTitle className="flex items-center gap-2"><Tags className="h-5 w-5 text-primary" /> Comparar por tag</CardTitle><p className="text-sm text-muted-foreground">Média dos treinos do mesmo tipo, com e sem a tag.</p></CardHeader>
    <CardContent className="space-y-5">{!tag || !kind ? <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Adicione tags como “Viagem”, “Cansado” ou “Em jejum” aos seus treinos para comparar o desempenho aqui.</p> : <>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Escolher a tag">{used.map(item => <Button key={item} size="sm" variant={item === tag ? "default" : "outline"} aria-pressed={item === tag} onClick={() => setPicked(item)}>{item}</Button>)}</div>
      {kinds.length > 1 && <div className="max-w-xs"><Label htmlFor="comparar-tipo" className="mb-2">Tipo de treino</Label><Select value={kind} onValueChange={setPickedKind}><SelectTrigger id="comparar-tipo" className="w-full"><SelectValue /></SelectTrigger><SelectContent>{kinds.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>}
      <table className="w-full text-sm"><caption className="mb-2 text-left font-semibold">{kind}</caption><thead><tr className="border-b text-left align-bottom text-xs text-muted-foreground"><th scope="col" className="py-2 pr-2 font-medium">Média</th><th scope="col" className="px-2 py-2 text-right font-medium"><span className="block font-bold text-foreground">{tag}</span>{plural(total)}</th><th scope="col" className="py-2 pl-2 text-right font-medium"><span className="block font-bold text-foreground">Sem a tag</span>{plural(rest)}</th></tr></thead>
        <tbody>{compareTag(same, tag).map(row => { const { label, format } = metrics[row.key]; return <tr key={row.key} className="border-b border-border/60"><th scope="row" className="py-2.5 pr-2 text-left font-normal text-muted-foreground">{label}</th><td className="px-2 py-2.5 text-right font-bold tabular-nums">{row.withTag === null ? "sem dado" : format(row.withTag)}</td><td className="py-2.5 pl-2 text-right font-bold tabular-nums">{row.without === null ? "sem dado" : format(row.without)}</td></tr>; })}</tbody></table>
      {Math.min(total, rest) < 3 && <p className="text-xs text-muted-foreground">Ainda há poucos treinos para comparar. Com três ou mais de cada lado, a média fica mais confiável.</p>}
    </>}</CardContent></Card>;
}
