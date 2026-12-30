import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { linkFailed, passwordMatches, supabase } from "@/lib/supabase";
import type { AuthError } from "@supabase/supabase-js";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

export function explain(error: AuthError) {
  if (error.code === "invalid_credentials") return "E-mail ou senha incorretos.";
  if (error.code === "email_not_confirmed") return "Abra o link do convite no seu e-mail antes de entrar.";
  if (error.code === "same_password") return "Escolha uma senha diferente da anterior.";
  if (error.code === "weak_password") return "Essa senha é fraca. Use pelo menos 8 caracteres, com letras e números.";
  if (error.code === "mfa_verification_failed") return "Código incorreto. Confira o aplicativo autenticador e tente o código mais novo.";
  if (error.code === "mfa_challenge_expired") return "O código venceu. Digite o mais novo.";
  if (error.status === 429) return "Muitas tentativas seguidas. Aguarde alguns minutos.";
  if (/fetch/i.test(error.message)) return "Sem conexão com o servidor. Verifique a internet.";
  return "Não foi possível concluir. Tente de novo.";
}

export function BrandScreen({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center p-5">
    <div className="w-full max-w-md">
      <img src="/brand/fyt-vertical.webp" alt="fyt" width={842} height={900} className="brand-logo mx-auto h-52 w-auto" />
      <section className="mt-6 rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
        {children}
      </section>
      <p className="mt-6 text-center text-sm font-semibold text-emphasis">fyt.ynfra.pro</p>
    </div>
  </main>;
}

export function Login() {
  const [forgot, setForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(linkFailed ? "Este link expirou ou já foi usado. Peça um novo em “Esqueci a senha”." : "");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage("");
    if (forgot) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
      setMessage(error ? explain(error) : "Se este e-mail tiver conta, você receberá um link para criar outra senha.");
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMessage(explain(error));
    }
    setBusy(false);
  };

  return <BrandScreen title={forgot ? "Recuperar acesso" : "Entrar"} text={forgot ? "Informe o e-mail da sua conta. O link chega em alguns minutos." : "Controle de saúde, dieta e exercícios. O acesso é por convite."}>
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></div>
      {!forgot && <div className="space-y-2"><Label htmlFor="password">Senha</Label><Input id="password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></div>}
      {message && <p role="alert" className="rounded-xl border bg-muted p-3 text-sm">{message}</p>}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Aguarde…" : forgot ? "Enviar link" : "Entrar"}</Button>
      <Button type="button" variant="ghost" className="w-full" onClick={() => { setForgot(!forgot); setMessage(""); }}>{forgot ? "Voltar para o login" : "Esqueci a senha"}</Button>
    </form>
  </BrandScreen>;
}

/** `askCurrent` fica de fora no convite e na recuperação, quando a pessoa não tem ou não lembra a senha. */
export function PasswordForm({ onSaved, action, askCurrent = false }: { onSaved: () => void; action: string; askCurrent?: boolean }) {
  const { user } = useAuth();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (password !== repeat) { setMessage("As duas senhas não são iguais."); return; }
    setBusy(true); setMessage("");
    if (askCurrent) {
      const wrong = await passwordMatches(user!.email!, current);
      if (wrong) { setBusy(false); setMessage(wrong.code === "invalid_credentials" ? "A senha atual está incorreta." : explain(wrong)); return; }
    }
    const { error } = await supabase.auth.updateUser(askCurrent ? { password, current_password: current } : { password });
    setBusy(false);
    if (error) { setMessage(explain(error)); return; }
    setCurrent(""); setPassword(""); setRepeat("");
    toast.success("Senha salva.");
    onSaved();
  };
  return <form onSubmit={submit} className="space-y-4">
    {askCurrent && <div className="space-y-2"><Label htmlFor="current-password">Senha atual</Label><Input id="current-password" type="password" autoComplete="current-password" required value={current} onChange={event => setCurrent(event.target.value)} /></div>}
    <div className="space-y-2"><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} /></div>
    <div className="space-y-2"><Label htmlFor="repeat-password">Repita a senha</Label><Input id="repeat-password" type="password" autoComplete="new-password" minLength={8} required value={repeat} onChange={event => setRepeat(event.target.value)} /></div>
    {message && <p role="alert" className="rounded-xl border bg-muted p-3 text-sm">{message}</p>}
    <Button type="submit" className="w-full" disabled={busy}>{busy ? "Salvando…" : action}</Button>
  </form>;
}

export function SetPassword() {
  const { passwordSaved } = useAuth();
  return <BrandScreen title="Crie sua senha" text="Use pelo menos 8 caracteres. Você vai usar este e-mail e esta senha em qualquer aparelho."><PasswordForm action="Salvar e entrar" onSaved={passwordSaved} /></BrandScreen>;
}

/** Campo e envio do código de seis dígitos, usados ao entrar e ao ligar as duas etapas. */
export function CodeForm({ factorId, action, onDone }: { factorId: () => Promise<string>; action: string; onDone?: () => void }) {
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: await factorId(), code });
      if (error) { setCode(""); setMessage(explain(error)); } else onDone?.();
    } catch (error) { setMessage((error as Error).message); }
    setBusy(false);
  };
  return <form onSubmit={submit} className="space-y-4">
    <div className="space-y-2"><Label htmlFor="mfa-code">Código de 6 números</Label><Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={event => setCode(event.target.value.replace(/\D/g, ""))} /></div>
    {message && <p role="alert" className="rounded-xl border bg-muted p-3 text-sm">{message}</p>}
    <Button type="submit" className="w-full" disabled={busy || code.length < 6}>{busy ? "Conferindo…" : action}</Button>
  </form>;
}

export function EnterCode() {
  const { user, signOut } = useAuth();
  return <BrandScreen title="Código de acesso" text="Abra o aplicativo autenticador e digite o código que aparece para o fyt.">
    <CodeForm action="Entrar" factorId={async () => user!.factors!.find(factor => factor.status === "verified")!.id} />
    <Button type="button" variant="ghost" className="mt-4 w-full" onClick={() => void signOut()}>Voltar para o login</Button>
  </BrandScreen>;
}
