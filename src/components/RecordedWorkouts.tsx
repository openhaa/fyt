import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { formatHours } from "@shared/sleep";
import { Watch } from "lucide-react";

const names: Record<string, string> = {
  walking: "Caminhada", running: "Corrida", cycling: "Bicicleta", swimming: "Natação", hiking: "Trilha", yoga: "Ioga",
  elliptical: "Elíptico", rowing: "Remo", traditional_strength_training: "Musculação", functional_strength_training: "Treino funcional",
};

/** Treinos que chegaram do Apple Saúde. Não contam no ciclo nem no XP dos treinos guiados. */
export default function RecordedWorkouts() {
  const { activeProfile } = useProfile();
  const workouts = api.recordedWorkouts.list.useQuery({ profileId: activeProfile?.id ?? 0 }, { enabled: !!activeProfile });
  if (!workouts.data?.length) return null;
  return <Card className="shadow-soft"><CardHeader><CardTitle className="flex items-center gap-2"><Watch className="h-5 w-5 text-primary" /> Gravados pelo relógio</CardTitle><p className="text-sm text-muted-foreground">Vêm do Apple Saúde e não contam no ciclo dos treinos guiados.</p></CardHeader>
    <CardContent><ul className="grid gap-3 lg:grid-cols-2">{workouts.data.map(item => <li key={item.id} className="rounded-xl bg-muted/45 p-4"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{item.title || names[item.activity] || "Treino"}</p><p className="text-xs text-muted-foreground">{new Date(item.startedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p></div><Badge variant="outline">{item.sourceApp}</Badge></div>
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Fact label="Duração" value={formatHours(item.durationSeconds / 3600)} />
        {item.distanceKm != null && item.distanceKm > 0 && <Fact label="Distância" value={`${item.distanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} km`} />}
        {item.activeCalories != null && <Fact label="Calorias" value={`${Math.round(item.activeCalories)} kcal`} />}
        {item.averageHeartRate != null && <Fact label="FC média" value={`${item.averageHeartRate} bpm`} />}
        {item.maxHeartRate != null && <Fact label="FC máxima" value={`${item.maxHeartRate} bpm`} />}
      </dl></li>)}</ul></CardContent></Card>;
}

function Fact({ label, value }: { label: string; value: string }) { return <div><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-bold">{value}</dd></div>; }
