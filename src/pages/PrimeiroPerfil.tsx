import ImportBackup from "@/components/ImportBackup";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { api } from "@/lib/api";
import { useState } from "react";
import { toast } from "sonner";
import { BrandScreen } from "./Entrar";

export default function PrimeiroPerfil() {
  const { signOut } = useAuth();
  const [name, setName] = useState("");
  const create = api.profiles.create.useMutation({ onError: error => toast.error(error.message) });
  return <BrandScreen title="Vamos começar" text="Crie seu perfil. Altura, peso e condições de saúde você completa depois, em Ajustes.">
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); create.mutate({ name: name.trim(), isDefault: true }); }}>
      <div className="space-y-2"><Label htmlFor="first-name">Seu nome</Label><Input id="first-name" autoComplete="given-name" maxLength={120} required value={name} onChange={event => setName(event.target.value)} /></div>
      <Button type="submit" size="lg" className="w-full" disabled={!name.trim() || create.isPending}>Criar perfil</Button>
    </form>
    <div className="mt-6 space-y-3 border-t pt-6"><p className="text-sm text-muted-foreground">Tem um arquivo exportado do site antigo?</p><ImportBackup className="w-full" /><Button variant="ghost" className="w-full" onClick={() => void signOut()}>Sair da conta</Button></div>
  </BrandScreen>;
}
