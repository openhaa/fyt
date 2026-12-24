import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { Upload } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";

export default function ImportBackup({ className }: { className?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const importBackup = api.profiles.importBackup.useMutation({
    onSuccess: summary => toast.success(`Backup importado: ${summary.measurements} medição(ões), ${summary.activity} atividade(s), ${summary.workouts} treino(s), ${summary.fasts} jejum(ns) e ${summary.health} registro(s) de saúde novos.`),
    onError: error => toast.error(error.message),
  });
  const read = async (file: File) => {
    try { importBackup.mutate(JSON.parse(await file.text())); }
    catch { toast.error("Este arquivo não é um backup válido."); }
  };
  return <>
    <input ref={input} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo de backup" onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void read(file); }} />
    <Button type="button" variant="outline" className={className} disabled={importBackup.isPending} onClick={() => input.current?.click()}><Upload className="h-4 w-4" /> {importBackup.isPending ? "Importando…" : "Importar backup"}</Button>
  </>;
}
