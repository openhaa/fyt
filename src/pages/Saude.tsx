import Documentos from "@/components/saude/Documentos";
import Exames from "@/components/saude/Exames";
import FormDialog, { type Field, type Values } from "@/components/saude/FormDialog";
import Impressao from "@/components/saude/Impressao";
import LinhaDoTempo from "@/components/saude/LinhaDoTempo";
import Resumo from "@/components/saude/Resumo";
import type { Editing, HealthData } from "@/components/saude/shared";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import type { HealthItemKind } from "@/lib/types";
import { localDateKey } from "@shared/dates";
import { buildSeries, categories, derive, markerInfo, markerKey, markers, parseNumber, type Category, type DatePrecision, type Result } from "@shared/health";
import { tagCounts } from "@shared/tags";
import { FlaskConical, Plus, Printer } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const kinds: Record<HealthItemKind, string> = { condition: "Condição ou diagnóstico", medication: "Medicamento em uso", allergy: "Alergia", surgery: "Cirurgia", family: "Histórico da família", alert: "Ponto para conversar com o médico" };

const itemFields = (kind: HealthItemKind): Field[] => [
  { key: "title", label: kinds[kind], required: true, maxLength: 200, placeholder: kind === "medication" ? "Nome e dose" : undefined },
  { key: "detail", label: kind === "medication" ? "Como toma" : "Detalhes", type: "textarea" },
  ...(kind === "alert" ? [] : [{ key: "since", label: "Desde (opcional)", placeholder: "Ex.: 2019" }]),
];
const eventFields = (tags: string[]): Field[] => [
  { key: "title", label: "Título", required: true, maxLength: 200 },
  { key: "category", label: "Tipo", options: categories, half: true },
  { key: "eventDate", label: "Data", type: "date", required: true, half: true },
  { key: "datePrecision", label: "Precisão da data", options: { day: "Dia exato", month: "Só mês e ano", year: "Só o ano" }, half: true },
  { key: "highlight", label: "Mais importante?", options: { no: "Não", yes: "Sim" }, half: true },
  { key: "tags", label: "Tags", type: "tags", suggestions: tags, placeholder: "Ex.: Ombro, Check-up 2026" },
  { key: "summary", label: "O que foi dito ou encontrado", type: "textarea" },
  { key: "place", label: "Local", half: true }, { key: "professional", label: "Profissional", half: true },
  { key: "cid", label: "CID", half: true, maxLength: 40 }, { key: "daysOff", label: "Dias de afastamento", type: "decimal", half: true },
  { key: "documents", label: "Nomes dos arquivos, um por linha", type: "textarea", placeholder: "20260101-Exame.pdf" },
];
const resultFields: Field[] = [
  { key: "marker", label: "Exame", required: true, maxLength: 80, suggestions: markers.map(item => item.label), placeholder: "Digite para procurar" },
  { key: "value", label: "Resultado", type: "decimal", required: true, half: true }, { key: "unit", label: "Unidade", half: true },
  { key: "refLow", label: "Referência: de", type: "decimal", half: true }, { key: "refHigh", label: "Referência: até", type: "decimal", half: true },
  { key: "collectedOn", label: "Data da coleta", type: "date", required: true, half: true }, { key: "lab", label: "Laboratório", half: true },
];
const text = (value: string | undefined) => value?.trim() || null;
const shown = (value: number | null | undefined) => value == null ? "" : String(value).replace(".", ",");

export default function Saude() {
  const profile = useProfile().activeProfile!, profileId = profile.id;
  const items = api.health.items.list.useQuery({ profileId }), events = api.health.events.list.useQuery({ profileId });
  const results = api.health.results.list.useQuery({ profileId }), files = api.health.files.list.useQuery({ profileId });
  const weights = api.measurements.list.useQuery({ profileId, limit: 500 });
  const doses = api.treatment.doses.list.useQuery({ profileId }), symptoms = api.treatment.symptoms.list.useQuery({ profileId }), plan = api.treatment.plan.get.useQuery({ profileId });
  const [tab, setTab] = useState("resumo");
  const [marker, setMarker] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);

  const done = { onSuccess: () => { setEditing(null); toast.success("Histórico de saúde atualizado."); }, onError: (error: Error) => { toast.error(error.message); } };
  const saveItem = api.health.items.save.useMutation(done), saveEvent = api.health.events.save.useMutation(done), saveResult = api.health.results.save.useMutation(done);
  const removeItem = api.health.items.remove.useMutation(done), removeEvent = api.health.events.remove.useMutation(done), removeResult = api.health.results.remove.useMutation(done);
  const saving = [saveItem, saveEvent, saveResult, removeItem, removeEvent, removeResult].some(item => item.isPending);

  const data = useMemo<HealthData>(() => {
    const rows: Result[] = (results.data ?? []).map(({ marker, collectedOn, value, unit, refLow, refHigh }) => ({ marker, collectedOn, value, unit, refLow, refHigh }));
    return { profileId, items: items.data ?? [], events: events.data ?? [], results: results.data ?? [], files: files.data ?? [], treatmentStart: doses.data?.length ? doses.data[doses.data.length - 1].takenAt : null, series: buildSeries([...rows, ...derive(rows, profile)]) };
  }, [doses.data, events.data, files.data, items.data, profile, profileId, results.data]);

  const error = items.error ?? events.error ?? results.error;
  if (error) return <div className="page-container"><p role="alert">{error.message}</p></div>;
  if (items.isLoading || events.isLoading || results.isLoading) return <div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>;

  const form = () => {
    if (!editing) return null;
    const base = { saving, onClose: () => setEditing(null) };
    if (editing.type === "item") {
      const { item, kind } = editing;
      return <FormDialog {...base} guide="form-item" title={item ? "Editar" : "Adicionar"} description={kinds[kind]} fields={itemFields(kind)} initial={{ title: item?.title ?? "", detail: item?.detail ?? "", since: item?.since ?? "" }}
        onSave={values => { if (!text(values.title)) return void toast.error("Preencha o primeiro campo."); saveItem.mutate({ profileId, id: item?.id ?? null, values: { kind, title: values.title.trim(), detail: text(values.detail), since: text(values.since) } }); }}
        onRemove={item && (() => removeItem.mutate({ id: item.id }))} />;
    }
    if (editing.type === "event") {
      const { item } = editing;
      return <FormDialog {...base} guide="form-registro" title={item ? "Editar registro" : "Novo registro"} description="Consulta, exame, receita, atestado, vacina ou outro fato da sua saúde." fields={eventFields(tagCounts(data.events).map(row => row.tag))}
        initial={{ title: item?.title ?? "", category: item?.category ?? "consultation", eventDate: item?.eventDate ?? localDateKey(), datePrecision: item?.datePrecision ?? "day", highlight: item?.highlight ? "yes" : "no", summary: item?.summary ?? "", place: item?.place ?? "", professional: item?.professional ?? "", cid: item?.cid ?? "", daysOff: shown(item?.daysOff), documents: item?.documents.join("\n") ?? "", tags: item?.tags.join("\n") ?? "" }}
        onSave={values => {
          const daysOff = parseNumber(values.daysOff);
          if (daysOff !== null && !Number.isInteger(daysOff)) return void toast.error("Informe os dias de afastamento em número inteiro.");
          if (!text(values.title)) return void toast.error("Preencha o título.");
          saveEvent.mutate({ profileId, id: item?.id ?? null, values: { title: values.title.trim(), category: values.category as Category, eventDate: values.eventDate, datePrecision: values.datePrecision as DatePrecision, highlight: values.highlight === "yes", summary: text(values.summary), place: text(values.place), professional: text(values.professional), cid: text(values.cid), daysOff, documents: values.documents.split("\n").map(name => name.trim()).filter(Boolean), tags: values.tags ? values.tags.split("\n") : [] } });
        }}
        onRemove={item && (() => removeEvent.mutate({ id: item.id }))} />;
    }
    const { item } = editing;
    // Ao escolher um exame já registrado, unidade e faixa vêm do último resultado.
    const suggest = (key: string, value: string, values: Values): Values => {
      if (key !== "marker") return values;
      const found = markerKey(value), last = data.results.find(row => row.marker === found);
      if (!last && !markers.some(row => row.key === found)) return values;
      return { ...values, unit: last?.unit || markerInfo(found).unit, refLow: shown(last?.refLow), refHigh: shown(last?.refHigh) };
    };
    return <FormDialog {...base} guide="form-resultado" title={item ? "Editar resultado" : "Novo resultado"} description="Copie o valor e a faixa de referência como estão no laudo." fields={resultFields} onFieldChange={item ? undefined : suggest}
      initial={{ marker: item ? markerInfo(item.marker).label : "", value: shown(item?.value), unit: item?.unit ?? "", refLow: shown(item?.refLow), refHigh: shown(item?.refHigh), collectedOn: item?.collectedOn ?? localDateKey(), lab: item?.lab ?? "" }}
      onSave={values => {
        const value = parseNumber(values.value), refLow = parseNumber(values.refLow), refHigh = parseNumber(values.refHigh);
        if (value === null || [value, refLow, refHigh].some(Number.isNaN)) return void toast.error("Confira os valores: use apenas números.");
        if (refLow !== null && refHigh !== null && refLow > refHigh) return void toast.error("O início da faixa de referência é maior que o fim.");
        const key = markerKey(values.marker);
        if (!key) return void toast.error("Informe o exame.");
        setMarker(key);
        saveResult.mutate({ profileId, id: item?.id ?? null, values: { marker: key, value, unit: values.unit.trim(), refLow, refHigh, collectedOn: values.collectedOn, lab: text(values.lab) } });
      }}
      onRemove={item && (() => removeResult.mutate({ id: item.id }))} />;
  };

  return <div className="page-container">
    <Impressao data={data} profile={profile} weight={weights.data?.find(item => item.weightKg !== null)} treatment={{ plan: plan.data ?? null, doses: doses.data ?? [], symptoms: symptoms.data ?? [], weights: weights.data ?? [] }} />
    <div className="space-y-6 print:hidden">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Histórico de saúde</p><h2 className="text-3xl font-extrabold">Tudo para a próxima consulta</h2><p className="mt-2 max-w-2xl text-muted-foreground">Exames, diagnósticos e documentos em um só lugar. O fyt organiza as informações e não substitui a avaliação médica.</p></div>
        <div className="flex flex-wrap gap-2"><Button data-tour="saude-registro" onClick={() => setEditing({ type: "event" })}><Plus className="h-4 w-4" /> Registro</Button><Button data-tour="saude-resultado" variant="outline" onClick={() => setEditing({ type: "result" })}><FlaskConical className="h-4 w-4" /> Resultado</Button><Button data-tour="saude-imprimir" variant="outline" onClick={() => window.print()}><Printer className="h-4 w-4" /> Resumo para o médico</Button></div></div>
      <Tabs value={tab} onValueChange={setTab}><TabsList data-tour="saude-abas" className="grid h-11 w-full grid-cols-4 sm:max-w-xl"><TabsTrigger value="resumo">Resumo</TabsTrigger><TabsTrigger value="exames">Exames</TabsTrigger><TabsTrigger value="linha">Linha<span className="hidden sm:inline"> do tempo</span></TabsTrigger><TabsTrigger value="documentos">Arquivos</TabsTrigger></TabsList>
        <TabsContent value="resumo" className="mt-4"><Resumo data={data} profile={profile} weights={weights.data ?? []} onEdit={setEditing} onMarker={key => { setMarker(key); setTab("exames"); window.scrollTo({ top: 0 }); }} /></TabsContent>
        <TabsContent value="exames" className="mt-4"><Exames data={data} selected={marker} onSelect={setMarker} hasDiabetes={profile.hasDiabetes} onEdit={setEditing} /></TabsContent>
        <TabsContent value="linha" className="mt-4"><LinhaDoTempo data={data} onEdit={setEditing} /></TabsContent>
        <TabsContent value="documentos" className="mt-4">{files.error && <p role="alert" className="mb-4 text-sm text-destructive">{files.error.message}</p>}<Documentos data={data} /></TabsContent>
      </Tabs>
    </div>
    {form()}
  </div>;
}
