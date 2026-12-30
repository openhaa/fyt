import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { CodeForm, explain } from "@/pages/Entrar";
import { LogOut, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type Setup = { id: string; qr: string; secret: string };

/** Duas etapas com aplicativo autenticador. Depois de ligadas, o banco só entrega dados a quem digitou o código. */
export function TwoStep() {
  const [active, setActive] = useState<string | null>();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    if (data) setActive(data.totp[0]?.id ?? null);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const start = async () => {
    setBusy(true);
    // Uma tentativa que ficou pela metade impediria começar de novo.
    const { data: existing } = await supabase.auth.mfa.listFactors();
    for (const factor of existing?.all ?? []) if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "fyt", issuer: "fyt by Ynfra.pro" });
    setBusy(false);
    if (error) { toast.error(explain(error)); return; }
    setSetup({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };
  const stop = async () => {
    if (!active || !window.confirm("Desligar a verificação em duas etapas? Só a senha vai proteger a conta.")) return;
    setBusy(true);
    const { error } = await supabase.auth.mfa.unenroll({ factorId: active });
    if (!error) await supabase.auth.refreshSession();
    setBusy(false);
    if (error) { toast.error(explain(error)); return; }
    setActive(null);
    toast.success("Verificação em duas etapas desligada.");
  };

  return <details><summary className="cursor-pointer text-sm font-semibold text-primary">Verificação em duas etapas {active && <Badge className="ml-2">Ligada</Badge>}</summary>
    <div className="mt-4 space-y-4">
      {active === undefined ? <p className="text-sm text-muted-foreground">Carregando…</p>
        : active ? <><p className="text-sm text-muted-foreground">Ao entrar, o fyt pede a senha e o código do aplicativo autenticador.</p><Button variant="outline" className="w-full" disabled={busy} onClick={() => void stop()}>Desligar</Button></>
        : setup ? <>
          <p className="text-sm text-muted-foreground">Leia o código com um aplicativo autenticador, como o app Senhas do iPhone ou o Google Authenticator. Depois, digite o número que aparecer.</p>
          <img src={setup.qr} alt="Código para o aplicativo autenticador" className="mx-auto h-48 w-48 rounded-xl bg-white p-2" />
          <div className="text-sm"><p className="text-muted-foreground">No mesmo celular, copie esta chave para o aplicativo. Guarde uma cópia em lugar seguro: ela recupera o código se você trocar de celular.</p><p className="mt-2 select-all break-all rounded-xl bg-muted p-3 font-mono">{setup.secret}</p></div>
          <CodeForm action="Ligar" factorId={async () => setup.id} onDone={() => { setSetup(null); void load(); toast.success("Verificação em duas etapas ligada."); }} />
        </>
        : <><p className="text-sm text-muted-foreground">Além da senha, o fyt passa a pedir um código que muda a cada 30 segundos. Quem descobrir a sua senha não entra sem ele.</p><Button variant="outline" className="w-full" disabled={busy} onClick={() => void start()}><ShieldCheck className="h-4 w-4" /> {busy ? "Preparando…" : "Ligar"}</Button></>}
    </div>
  </details>;
}

export function SignOutEverywhere() {
  const { signOutEverywhere } = useAuth();
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    if (!window.confirm("Sair do fyt em todos os aparelhos, inclusive neste?")) return;
    setBusy(true);
    try { await signOutEverywhere(); } catch (error) { toast.error((error as Error).message); setBusy(false); }
  };
  return <div className="space-y-2"><Button variant="outline" className="w-full" disabled={busy} onClick={() => void leave()}><LogOut className="h-4 w-4" /> {busy ? "Saindo…" : "Sair de todos os aparelhos"}</Button>
    <p className="text-xs text-muted-foreground">Use se perder um aparelho. Os outros podem levar até uma hora para sair, e os avisos deles param na hora.</p></div>;
}
