import FormDialog, { type Field, type Values } from "@/components/saude/FormDialog";
import Aplicacoes from "@/components/tratamento/Aplicacoes";
import Estoque from "@/components/tratamento/Estoque";
import Evolucao from "@/components/tratamento/Evolucao";
import Lembrete from "@/components/tratamento/Lembrete";
import { dayOf, dueText, number, Syringe, Warnings, weekday, type Editing, type TreatmentData } from "@/components/tratamento/shared";
import Sintomas from "@/components/tratamento/Sintomas";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import type { TreatmentPlanInput } from "@/lib/types";
import { localDateTimeValue } from "@shared/dates";
import { parseNumber } from "@shared/health";
import { doseNotices, intensities, nextDose, sites, stockLeft, suggestSite, symptoms, warnings, type Intensity, type NextDose, type Site, type Symptom } from "@shared/treatment";
import { CalendarClock, HeartPulse, Settings2, Syringe as SyringeIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

const text = (value: string | undefined) => value?.trim() || null;
const shown = (value: number | null | undefined) => value == null ? "" : String(value).replace(".", ",");
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
const positive = (value: string) => { const parsed = parseNumber(value); return parsed !== null && parsed > 0 ? parsed : null; };

function lateText(next: NextDose) {
  if (next.late === "take") return `A bula da tirzepatida permite aplicar até 4 dias depois: até ${new Date(next.takeUntil).toLocaleString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}. Depois disso, pule esta dose. Nunca aplique duas para compensar.`;
  if (next.late === "skip") return `Passaram mais de 4 dias. A bula da tirzepatida manda pular esta dose e voltar no dia normal: ${weekday(next.resumeAt)}. Se já perdeu mais de uma, fale com o médico antes de retomar.`;
  return "Veja na bula o que fazer em caso de atraso, ou pergunte ao médico. Nunca aplique duas doses para compensar.";
}

export default function Tratamento() {
  const profileId = useProfile().activeProfile!.id;
  const plan = api.treatment.plan.get.useQuery({ profileId }), doses = api.treatment.doses.list.useQuery({ profileId });
  const symptomLogs = api.treatment.symptoms.list.useQuery({ profileId }), stock = api.treatment.stock.list.useQuery({ profileId });
  const weights = api.measurements.list.useQuery({ profileId, limit: 500 }), results = api.health.results.list.useQuery({ profileId }), goal = api.goals.latest.useQuery({ profileId });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60_000); return () => window.clearInterval(timer); }, []);

  const done = { onSuccess: () => { setEditing(null); setNow(Date.now()); toast.success("Tratamento atualizado."); }, onError: (error: Error) => { toast.error(error.message); } };
  const savePlan = api.treatment.plan.save.useMutation(done), saveDose = api.treatment.doses.save.useMutation(done), saveSymptom = api.treatment.symptoms.save.useMutation(done), saveStock = api.treatment.stock.save.useMutation(done);
  const removeDose = api.treatment.doses.remove.useMutation(done), removeSymptom = api.treatment.symptoms.remove.useMutation(done), removeStock = api.treatment.stock.remove.useMutation(done);
  const saving = [savePlan, saveDose, saveSymptom, saveStock, removeDose, removeSymptom, removeStock].some(item => item.isPending);

  const data = useMemo<TreatmentData>(() => ({ profileId, plan: plan.data ?? null, doses: doses.data ?? [], symptoms: symptomLogs.data ?? [], stock: stock.data ?? [] }), [doses.data, plan.data, profileId, stock.data, symptomLogs.data]);
  const error = plan.error ?? doses.error ?? symptomLogs.error ?? stock.error;
  if (error) return <div className="page-container"><p role="alert">{error.message}</p></div>;
  if ([plan, doses, symptomLogs, stock].some(item => item.isLoading)) return <div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>;

  const last = data.doses[0], next = nextDose(data.doses, data.plan?.intervalDays ?? 7, now);
  const available = data.stock.filter(item => stockLeft(item, data.doses).units > 0);
  const current = available.find(item => item.id === last?.stockId) ?? available.find(item => item.medication === last?.medication) ?? available[0];
  const planValues = (changes: Partial<TreatmentPlanInput>): TreatmentPlanInput => ({
    medication: data.plan?.medication ?? last?.medication ?? current?.medication ?? "Tirzepatida", intervalDays: data.plan?.intervalDays ?? 7, nextDoseMg: data.plan?.nextDoseMg ?? null, nextDoseFrom: data.plan?.nextDoseFrom ?? null,
    notes: data.plan?.notes ?? null, reminderOn: data.plan?.reminderOn ?? false, reminderTime: data.plan?.reminderTime ?? "09:00", timeZone: zone(), ...changes,
  });
  const names = [...new Set([...data.stock, ...data.doses].map(item => item.medication).concat("Tirzepatida"))];

  const form = () => {
    if (!editing) return null;
    const base = { saving, onClose: () => setEditing(null) };
    if (editing.type === "plan") {
      const fields: Field[] = [
        { key: "medication", label: "Medicamento", required: true, maxLength: 120, suggestions: names },
        { key: "intervalDays", label: "Intervalo (dias)", type: "decimal", required: true, half: true }, { key: "reminderTime", label: "Hora do lembrete", type: "time", required: true, half: true },
        { key: "nextDoseMg", label: "Próxima dose definida (mg)", type: "decimal", half: true }, { key: "nextDoseFrom", label: "A partir de", type: "date", half: true },
        { key: "notes", label: "Orientações do médico", type: "textarea" },
      ], start = planValues({});
      return <FormDialog {...base} guide="form-plano" title="Plano do tratamento" description="Anote o que o seu médico definiu. O fyt não sugere dose." fields={fields}
        initial={{ medication: start.medication, intervalDays: shown(start.intervalDays), reminderTime: start.reminderTime.slice(0, 5), nextDoseMg: shown(start.nextDoseMg), nextDoseFrom: start.nextDoseFrom ?? "", notes: start.notes ?? "" }}
        onSave={values => {
          const interval = positive(values.intervalDays), dose = values.nextDoseMg.trim() ? positive(values.nextDoseMg) : null;
          if (!text(values.medication)) return void toast.error("Informe o medicamento.");
          if (interval === null || !Number.isInteger(interval) || interval > 90) return void toast.error("Informe o intervalo em dias, de 1 a 90.");
          if (values.nextDoseMg.trim() && dose === null) return void toast.error("Confira a próxima dose: use apenas números.");
          savePlan.mutate({ profileId, values: planValues({ medication: values.medication.trim(), intervalDays: interval, nextDoseMg: dose, nextDoseFrom: values.nextDoseFrom || null, notes: text(values.notes), reminderTime: values.reminderTime }) });
        }} />;
    }
    if (editing.type === "dose") {
      const { item } = editing, linked = data.stock.find(row => row.id === item?.stockId);
      const choices = linked && !available.includes(linked) ? [linked, ...available] : available;
      const fields: Field[] = [
        { key: "takenAt", label: "Data e hora", type: "datetime-local", required: true },
        ...(choices.length ? [{ key: "stockId", label: "Do estoque", options: { none: "Não descontar", ...Object.fromEntries(choices.map(row => [String(row.id), `${row.medication} · ${number(row.doseMg)} mg${row.lot ? ` · lote ${row.lot}` : ""}`])) } }] : []),
        { key: "medication", label: "Medicamento", required: true, maxLength: 120, suggestions: names },
        { key: "doseMg", label: "Dose aplicada (mg)", type: "decimal", required: true, half: true }, { key: "site", label: "Local", options: sites, half: true },
        { key: "notes", label: "Observação", type: "textarea" },
      ];
      const pick = (key: string, value: string, values: Values): Values => {
        const row = key === "stockId" ? choices.find(option => String(option.id) === value) : undefined;
        // Frasco dividido não diz a dose aplicada; caneta e frasco de uso único dizem.
        return row ? { ...values, medication: row.medication, doseMg: row.split ? values.doseMg : shown(row.doseMg) } : values;
      };
      const stockId = item ? item.stockId : current?.id ?? null;
      return <FormDialog {...base} guide="form-aplicacao" title={item ? "Editar aplicação" : "Registrar aplicação"} description="Vale para a de hoje e para as que você já fez." fields={fields} onFieldChange={pick}
        initial={{ takenAt: localDateTimeValue(item ? new Date(item.takenAt) : new Date()), stockId: stockId === null ? "none" : String(stockId), medication: item?.medication ?? current?.medication ?? last?.medication ?? data.plan?.medication ?? "", doseMg: shown(item?.doseMg ?? (current && !current.split ? current.doseMg : last?.doseMg)), site: item ? item.site ?? "" : suggestSite(data.doses), notes: item?.notes ?? "" }}
        onSave={values => {
          const doseMg = positive(values.doseMg), takenAt = new Date(values.takenAt).getTime(), id = Number(values.stockId) || null, from = data.stock.find(row => row.id === id);
          if (!text(values.medication)) return void toast.error("Informe o medicamento.");
          if (doseMg === null || doseMg > 1000) return void toast.error("Confira a dose: use apenas números.");
          if (!Number.isFinite(takenAt) || takenAt > Date.now() + 5 * 60_000) return void toast.error("Informe uma data que já passou.");
          if (from && doseMg > from.doseMg) return void toast.error(`Cada unidade desse item tem ${number(from.doseMg)} mg. Confira a dose.`);
          if (from?.split && doseMg > stockLeft(from, data.doses.filter(row => row.id !== item?.id)).mg + 0.001) return void toast.error("Esse item não tem mais essa quantidade. Confira a dose ou o estoque.");
          const notices = doseNotices(data.doses.filter(row => row.id !== item?.id), { takenAt, medication: values.medication, doseMg });
          if (notices.length && !window.confirm(`${notices.join("\n")}\n\nSe não foi isso que o seu médico orientou, fale com ele. Salvar mesmo assim?`)) return;
          saveDose.mutate({ profileId, id: item?.id ?? null, values: { takenAt, stockId: id, medication: values.medication.trim(), doseMg, site: (values.site || null) as Site | null, notes: text(values.notes) } });
        }}
        onRemove={item && (() => removeDose.mutate({ id: item.id }))} />;
    }
    if (editing.type === "symptom") {
      const { item } = editing;
      const fields: Field[] = [
        { key: "symptom", label: "O que sentiu", options: symptoms }, { key: "intensity", label: "Intensidade", options: intensities, half: true },
        { key: "recordedAt", label: "Quando", type: "datetime-local", required: true, half: true }, { key: "notes", label: "Observação", type: "textarea" },
      ];
      return <FormDialog {...base} guide="form-sintoma" title={item ? "Editar sintoma" : "Registrar sintoma"} description="Em caso de sintoma forte, procure ajuda antes de registrar." fields={fields}
        initial={{ symptom: item?.symptom ?? "nausea", intensity: String(item?.intensity ?? 1), recordedAt: localDateTimeValue(item ? new Date(item.recordedAt) : new Date()), notes: item?.notes ?? "" }}
        onSave={values => {
          const recordedAt = new Date(values.recordedAt).getTime();
          if (!Number.isFinite(recordedAt) || recordedAt > Date.now() + 5 * 60_000) return void toast.error("Informe uma data que já passou.");
          saveSymptom.mutate({ profileId, id: item?.id ?? null, values: { recordedAt, symptom: values.symptom as Symptom, intensity: Number(values.intensity) as Intensity, notes: text(values.notes) } });
        }}
        onRemove={item && (() => removeSymptom.mutate({ id: item.id }))} />;
    }
    const { item } = editing;
    const fields: Field[] = [
      { key: "medication", label: "Medicamento", required: true, maxLength: 120, suggestions: names },
      { key: "doseMg", label: "mg por unidade", type: "decimal", required: true, half: true, placeholder: "Ex.: 5" }, { key: "volumeMl", label: "mL por frasco (opcional)", type: "decimal", half: true, placeholder: "Ex.: 0,5" },
      { key: "quantity", label: "Quantidade comprada", type: "decimal", required: true, half: true }, { key: "split", label: "Cada unidade dá", options: { no: "Uma aplicação", yes: "Mais de uma" }, half: true },
      { key: "lot", label: "Lote", half: true, maxLength: 60 }, { key: "expiresOn", label: "Validade", type: "date", half: true },
      { key: "outOfFridgeOn", label: "Fora da geladeira desde", type: "date", half: true }, { key: "notes", label: "Observação", type: "textarea" },
    ];
    return <FormDialog {...base} guide="form-estoque" title={item ? "Editar item" : "Caneta ou frasco"} description="Copie mg e mL como estão no rótulo. A conversão para a seringa depende deles." fields={fields}
      initial={{ medication: item?.medication ?? last?.medication ?? "", doseMg: shown(item?.doseMg), volumeMl: shown(item?.volumeMl), quantity: shown(item?.quantity ?? 1), split: item?.split ? "yes" : "no", lot: item?.lot ?? "", expiresOn: item?.expiresOn ?? "", outOfFridgeOn: item?.outOfFridgeOn ?? "", notes: item?.notes ?? "" }}
      onSave={values => {
        const doseMg = positive(values.doseMg), volumeMl = values.volumeMl.trim() ? positive(values.volumeMl) : null, quantity = parseNumber(values.quantity);
        if (!text(values.medication)) return void toast.error("Informe o medicamento.");
        if (doseMg === null || doseMg > 1000 || (values.volumeMl.trim() && (volumeMl === null || volumeMl > 100))) return void toast.error("Confira mg e mL: use apenas números.");
        if (quantity === null || !Number.isInteger(quantity) || quantity < 0 || quantity > 500) return void toast.error("Informe a quantidade em número inteiro.");
        saveStock.mutate({ profileId, id: item?.id ?? null, values: { medication: values.medication.trim(), doseMg, volumeMl, quantity, split: values.split === "yes", lot: text(values.lot), expiresOn: values.expiresOn || null, outOfFridgeOn: values.outOfFridgeOn || null, notes: text(values.notes) } });
      }}
      onRemove={item && (() => removeStock.mutate({ id: item.id }))} />;
  };

  return <div className="page-container space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Tratamento</p><h2 className="text-3xl font-extrabold">Aplicações, sintomas e resultados</h2><p className="mt-2 max-w-2xl text-muted-foreground">O fyt registra e lembra o que está na bula. Dose e mudanças são com o seu médico.</p></div>
      <div className="flex flex-wrap gap-2"><Button data-tour="trat-aplicacao" onClick={() => setEditing({ type: "dose" })}><SyringeIcon className="h-4 w-4" /> Aplicação</Button><Button data-tour="trat-sintoma" variant="outline" onClick={() => setEditing({ type: "symptom" })}><HeartPulse className="h-4 w-4" /> Sintoma</Button><Button data-tour="trat-plano" variant="outline" onClick={() => setEditing({ type: "plan" })}><Settings2 className="h-4 w-4" /> Plano</Button></div></div>
    <Warnings items={warnings(data.symptoms, now)} />
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card data-tour="trat-proxima" className="dark overflow-hidden border-0 bg-brand-plum text-white shadow-soft"><CardContent className="space-y-4 p-6"><CalendarClock className="h-6 w-6 text-brand-yellow" />
        {next ? <div><h3 className="text-2xl font-extrabold">{dueText(next)}</h3><p className="mt-1 text-white/80">{next.late ? lateText(next) : <span className="inline-block first-letter:uppercase">{weekday(next.dueAt)}</span>}</p><p className="mt-3 text-sm text-white/70">Última: {number(next.last.doseMg)} mg em {dayOf(next.last.takenAt)}</p></div>
          : <div><h3 className="text-2xl font-extrabold">Comece pela primeira aplicação</h3><p className="mt-1 text-white/80">Lance as datas que você já tem. A próxima é contada a partir da última.</p></div>}
        <Lembrete plan={data.plan} onEnabled={() => savePlan.mutate({ profileId, values: planValues({ reminderOn: true }) })} /></CardContent></Card>
      <div data-tour="trat-seringa">{current?.volumeMl ? <Syringe doseMg={last?.doseMg ?? null} vial={current} /> : <Card><CardContent className="p-6 text-sm text-muted-foreground"><p className="font-semibold text-foreground">Dose na seringa de 100 UI</p><p className="mt-1">Para ver quantas unidades puxar, cadastre o frasco no Estoque, com os mg e mL do rótulo.</p></CardContent></Card>}</div>
    </div>
    <Tabs defaultValue="aplicacoes"><TabsList data-tour="trat-abas" className="grid h-11 w-full grid-cols-4 sm:max-w-xl"><TabsTrigger value="aplicacoes">Doses</TabsTrigger><TabsTrigger value="sintomas">Sintomas</TabsTrigger><TabsTrigger value="evolucao">Evolução</TabsTrigger><TabsTrigger value="estoque">Estoque</TabsTrigger></TabsList>
      <TabsContent value="aplicacoes" className="mt-4"><Aplicacoes data={data} now={now} onEdit={setEditing} /></TabsContent>
      <TabsContent value="sintomas" className="mt-4"><Sintomas data={data} onEdit={setEditing} /></TabsContent>
      <TabsContent value="evolucao" className="mt-4"><Evolucao data={data} weights={weights.data ?? []} results={results.data ?? []} target={goal.data?.targetWeightKg ?? null} now={now} /></TabsContent>
      <TabsContent value="estoque" className="mt-4"><Estoque data={data} now={now} onEdit={setEditing} /></TabsContent></Tabs>
    {form()}
  </div>;
}
