import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import { categories, fileKey, formatDay } from "@shared/health";
import { FileText, FolderLock, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Empty, openFile, type HealthData } from "./shared";

const MAX = 20 * 1024 * 1024;
const types = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export default function Documentos({ data }: { data: HealthData }) {
  const input = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const upload = api.health.files.upload.useMutation({
    onSuccess: ({ sent, failed }) => { if (sent) toast.success(`${sent} ${sent === 1 ? "arquivo enviado" : "arquivos enviados"}.`); if (failed.length) toast.error(`Não foi possível enviar: ${failed.join(", ")}`); },
    onError: error => toast.error(error.message),
  });
  const remove = api.health.files.remove.useMutation({ onSuccess: () => { toast.success("Arquivo excluído do fyt."); }, onError: error => toast.error(error.message) });
  const pick = (list: FileList | null) => {
    const all = [...list ?? []], valid = all.filter(file => types.includes(file.type) && file.size <= MAX);
    if (valid.length < all.length) toast.error("Alguns arquivos ficaram de fora. São aceitos PDF, JPG, PNG e WebP de até 20 MB.");
    if (valid.length) upload.mutate({ profileId: data.profileId, picked: valid });
  };
  // O mesmo arquivo pode estar em mais de um registro; aqui ele aparece uma vez.
  const listed = [...new Map(data.events.flatMap(event => event.documents.map(name => [fileKey(name), { name, key: fileKey(name), event }] as const))).values()];
  const known = new Set(listed.map(item => item.key));
  const extra = data.files.filter(key => !known.has(key)).map(key => ({ name: key, key, event: null }));
  const rows = [...listed, ...extra], saved = listed.filter(item => data.files.includes(item.key)).length;
  const shown = rows.filter(item => `${item.name} ${item.event?.title ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <Card><CardHeader><div className="flex flex-wrap items-center justify-between gap-3"><CardTitle className="flex items-center gap-2"><FolderLock className="h-5 w-5 text-primary" /> Documentos</CardTitle><input ref={input} type="file" multiple accept={types.join(",")} className="hidden" aria-label="Documentos de saúde" onChange={event => { pick(event.target.files); event.target.value = ""; }} /><Button data-tour="arquivos-enviar" disabled={upload.isPending} onClick={() => input.current?.click()}><Upload className="h-4 w-4" /> {upload.isPending ? "Enviando…" : "Enviar arquivos"}</Button></div>
    <p className="text-sm text-muted-foreground">Área privada: só a sua conta abre. Selecione vários de uma vez; cada arquivo se liga ao registro que tem o mesmo nome. Mantenha os originais, porque o backup do fyt não inclui os PDFs.</p></CardHeader>
    <CardContent className="space-y-4">{listed.length > 0 && <div><p className="mb-2 text-sm font-semibold">{saved} de {listed.length} documentos dos registros já enviados</p><Progress value={saved / listed.length * 100} aria-label="Documentos enviados" /></div>}
      {rows.length ? <><Input aria-label="Procurar documento" value={search} onChange={event => setSearch(event.target.value)} placeholder="Procurar documento" />
        <ul data-tour="arquivos-lista" className="divide-y">{shown.map((item, index) => { const has = data.files.includes(item.key); return <li key={`${item.key}-${index}`} className="flex items-center gap-3 py-3"><FileText className={`h-5 w-5 shrink-0 ${has ? "text-primary" : "text-muted-foreground"}`} /><div className="min-w-0 flex-1"><p className="break-words text-sm font-semibold">{item.name}</p><p className="text-xs text-muted-foreground">{item.event ? `${formatDay(item.event.eventDate, item.event.datePrecision)} · ${categories[item.event.category]}` : "Sem registro ligado"}{!has && " · ainda não enviado"}</p></div>{has && <><Button size="sm" variant="outline" onClick={() => void openFile(data.profileId, item.name)}>Abrir</Button><Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" aria-label={`Excluir ${item.name}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Excluir ${item.name} do fyt?`)) remove.mutate({ profileId: data.profileId, name: item.key }); }}><Trash2 className="h-4 w-4" /></Button></>}</li>; })}</ul></> : <Empty>Nenhum documento ainda.</Empty>}
    </CardContent></Card>;
}
