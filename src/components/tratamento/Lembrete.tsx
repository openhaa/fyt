import { Button } from "@/components/ui/button";
import { disablePush, enablePush, pushOn } from "@/lib/push";
import type { TreatmentPlan } from "@/lib/types";
import { Bell, BellOff } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/** O horário vale para o perfil; a permissão vale para cada aparelho. */
export default function Lembrete({ plan, onEnabled }: { plan: TreatmentPlan | null; onEnabled: () => void }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { void pushOn().then(setOn, () => setOn(false)); }, []);
  const change = async (enable: boolean) => {
    setBusy(true);
    try {
      if (enable) { await enablePush(); onEnabled(); toast.success("Este aparelho vai receber o lembrete."); }
      else { await disablePush(); toast.success("Este aparelho não recebe mais o lembrete."); }
      setOn(enable);
    } catch (error) { toast.error((error as Error).message); }
    setBusy(false);
  };
  const active = on && plan?.reminderOn;
  return <div className="space-y-2">
    <Button variant="outline" className="w-full border-white/25 bg-white/5 text-white hover:bg-white/15 hover:text-white" disabled={busy || on === null} onClick={() => void change(!active)}>{active ? <BellOff className="h-4 w-4" /> : <Bell className="h-4 w-4" />} {active ? "Desligar lembrete neste aparelho" : "Lembrar neste aparelho"}</Button>
    <p className="text-xs text-white/70">{active ? `Avisa no dia da aplicação, às ${plan.reminderTime.slice(0, 5)}, mesmo com o app fechado. Se atrasar, avisa uma vez por dia, por até 4 dias.` : "No iPhone, o fyt precisa estar instalado na Tela de Início."}</p>
  </div>;
}
