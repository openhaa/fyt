import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import type { HealthEvent, HealthItem, HealthItemKind, LabResult } from "@/lib/types";
import { fileKey, type Series, type Status } from "@shared/health";
import { ArrowDown, ArrowUp, Check, FileText, Minus } from "lucide-react";
import { toast } from "sonner";

export type Editing = { type: "item"; item?: HealthItem; kind: HealthItemKind } | { type: "event"; item?: HealthEvent } | { type: "result"; item?: LabResult; marker?: string };
export type HealthData = { profileId: number; items: HealthItem[]; events: HealthEvent[]; results: LabResult[]; series: Series[]; files: string[]; treatmentStart: number | null };
export type Edit = (editing: Editing) => void;

/** A cor nunca vem sozinha: o ícone e o texto dizem a mesma coisa. */
const looks: Record<Status, { label: string; icon: typeof Check; className: string }> = {
  normal: { label: "Na faixa", icon: Check, className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-700 dark:text-emerald-300" },
  low: { label: "Abaixo", icon: ArrowDown, className: "border-sky-400/40 bg-sky-400/10 text-sky-700 dark:text-sky-300" },
  high: { label: "Acima", icon: ArrowUp, className: "border-rose-400/40 bg-rose-400/10 text-rose-800 dark:text-rose-300" },
  unknown: { label: "Sem faixa", icon: Minus, className: "text-muted-foreground" },
};
export function StatusBadge({ status }: { status: Status }) {
  const { label, icon: Icon, className } = looks[status];
  return <Badge variant="outline" className={className}><Icon />{label}</Badge>;
}

export const refText = (low: number | null, high: number | null) => {
  const text = (value: number) => value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return low !== null && high !== null ? `${text(low)} a ${text(high)}` : high !== null ? `até ${text(high)}` : low !== null ? `a partir de ${text(low)}` : "sem faixa";
};

export async function openFile(profileId: number, name: string) {
  // A aba é aberta no próprio toque: depois da espera, o navegador do celular a bloquearia.
  const tab = window.open("", "_blank");
  try {
    const url = await api.health.files.link(profileId, fileKey(name));
    if (tab) { tab.opener = null; tab.location.replace(url); } else window.location.assign(url);
  } catch (error) { tab?.close(); toast.error((error as Error).message); }
}

export function Documents({ names, data }: { names: string[]; data: HealthData }) {
  if (!names.length) return null;
  return <ul className="mt-3 flex flex-wrap gap-2">{names.map(name => {
    const saved = data.files.includes(fileKey(name));
    return <li key={name} className="max-w-full">{saved
      ? <button type="button" onClick={() => void openFile(data.profileId, name)} className="flex min-h-9 max-w-full items-center gap-2 rounded-lg border border-primary/50 bg-primary/10 px-3 py-1.5 text-left text-xs font-semibold text-primary"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">{name}</span></button>
      : <span className="flex max-w-full items-center gap-2 rounded-lg border border-dashed px-3 py-1.5 text-xs text-muted-foreground" title="Arquivo ainda não enviado"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">{name}</span></span>}</li>;
  })}</ul>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{children}</p>;
}
