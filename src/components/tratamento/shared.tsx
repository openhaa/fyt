import type { DoseLog, StockEntry, SymptomLog, TreatmentPlan } from "@/lib/types";
import { isTirzepatide, syringe, type NextDose, type Warning } from "@shared/treatment";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export type TreatmentData = { profileId: number; plan: TreatmentPlan | null; doses: DoseLog[]; symptoms: SymptomLog[]; stock: StockEntry[] };
export type Editing = { type: "plan" } | { type: "dose"; item?: DoseLog } | { type: "symptom"; item?: SymptomLog } | { type: "stock"; item?: StockEntry };
export type Edit = (editing: Editing) => void;

export const number = (value: number, digits = 2) => value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
export const dayOf = (at: number) => new Date(at).toLocaleDateString("pt-BR");
export const shortDay = (at: number) => new Date(at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
export const weekday = (at: number) => new Date(at).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" });
export const plural = (count: number, one: string, many: string) => `${number(count)} ${count === 1 ? one : many}`;

export function Warnings({ items }: { items: Warning[] }) {
  return items.map(item => <Alert key={item.title} variant="destructive"><ShieldAlert className="h-4 w-4" /><AlertTitle>{item.title}</AlertTitle><AlertDescription>{item.text}</AlertDescription></Alert>);
}

/** A dose da última aplicação e as etapas de 2,5 mg convertidas para a seringa de 100 UI. O número escrito diz o mesmo que o desenho. */
export function Syringe({ doseMg, vial }: { doseMg: number | null; vial: Pick<StockEntry, "medication" | "doseMg" | "volumeMl"> }) {
  const result = doseMg === null ? null : syringe(doseMg, vial), x = (value: number) => 20 + value * 5.2;
  const rows = isTirzepatide(vial.medication) ? [2.5, 5, 7.5, 10, 12.5, 15].flatMap(mg => { const row = syringe(mg, vial); return row ? [{ mg, ...row }] : []; }) : [];
  if (!result && !rows.length) return <Card><CardContent className="p-6 text-sm text-muted-foreground">Não dá para converter a dose para a seringa de 100 UI com o rótulo cadastrado. Confira mg e mL no Estoque.</CardContent></Card>;
  const mgPerUnit = vial.doseMg / vial.volumeMl! / 100;
  const where = (marks: number[]) => marks.length === 1 ? `no ${marks[0]}` : `entre ${marks[0]} (${number(marks[0] * mgPerUnit)} mg) e ${marks[1]} (${number(marks[1] * mgPerUnit)} mg)`;
  return <Card><CardContent className="space-y-3 p-6">
    <h3 className="font-bold">Dose na seringa de 100 UI</h3>
    {result && <><div><p className="text-sm text-muted-foreground">Última dose, {number(doseMg!)} mg</p><p className="text-3xl font-extrabold">{number(result.units, 1)} <span className="text-base font-semibold">unidades</span></p><p className="text-sm text-muted-foreground">Fica {where(result.marks)}.</p></div>
      <svg viewBox="0 0 560 70" className="w-full" aria-hidden>
        <rect x={x(0)} y={12} width={520} height={26} rx={4} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} />
        <rect x={x(0)} y={13} width={result.units * 5.2} height={24} rx={3} fill="var(--chart-1)" opacity={0.75} />
        {Array.from({ length: 51 }, (_, i) => i * 2).map(value => <line key={value} x1={x(value)} x2={x(value)} y1={38} y2={value % 10 === 0 ? 24 : 31} stroke="var(--foreground)" strokeWidth={value % 10 === 0 ? 1.6 : 0.8} />)}
        {Array.from({ length: 11 }, (_, i) => i * 10).map(value => <text key={value} x={x(value)} y={58} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--foreground)">{value}</text>)}
        <line x1={x(result.units)} x2={x(result.units)} y1={4} y2={42} stroke="var(--highlight)" strokeWidth={3} />
      </svg></>}
    {rows.length > 0 && <details open={!result}><summary className="cursor-pointer text-sm font-semibold text-primary">Ver a conversão das outras doses</summary><table className="mt-2 w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-1.5">Dose</th><th className="py-1.5">Unidades</th><th className="py-1.5">Na escala</th></tr></thead><tbody>{rows.map(row => <tr key={row.mg} className="border-b last:border-0"><td className="py-1.5">{number(row.mg)} mg</td><td className="font-semibold">{number(row.units, 1)}</td><td className="text-muted-foreground">{row.marks.length === 1 ? row.marks[0] : `${row.marks[0]} a ${row.marks[1]}`}</td></tr>)}</tbody></table></details>}
    <p className="text-xs leading-relaxed text-muted-foreground">Conta feita com o rótulo cadastrado: {number(vial.doseMg)} mg em {number(vial.volumeMl!)} mL, ou {number(mgPerUnit)} mg por unidade. Cada traço vale 2 unidades na seringa de 1 mL; nas de 0,3 e 0,5 mL, costuma valer 1. Guie-se pelo número impresso. É só conversão: a dose é a que o seu médico receitou.</p>
  </CardContent></Card>;
}

export function dueText(next: NextDose) {
  if (next.daysLeft === 0) return "Hoje é dia da aplicação";
  if (next.daysLeft > 0) return next.daysLeft === 1 ? "Próxima aplicação amanhã" : `Próxima aplicação em ${next.daysLeft} dias`;
  return `Aplicação atrasada há ${plural(-next.daysLeft, "dia", "dias")}`;
}
