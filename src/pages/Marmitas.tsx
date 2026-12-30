import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useProfile } from "@/contexts/ProfileContext";
import { api } from "@/lib/api";
import { parseMealPlan, type Receita } from "@shared/mealPlan";
import { ChefHat, ChevronDown, Clock, Info, Leaf, ShoppingCart, Snowflake, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const unit = (value: number, singular: string, plural: string) => `${value} ${value === 1 ? singular : plural}`;

function RecipeCard({ receita }: { receita: Receita }) {
  const [open, setOpen] = useState(false);
  const id = `receita-${receita.id}`;
  return <Card data-tour="marmitas-receita" className="gap-0 overflow-hidden py-0">
    <div className={`recipe-cover relative flex items-end justify-between p-3 ${receita.imagem ? "aspect-[3/2]" : "h-32"}`}>{receita.imagem ? <img src={receita.imagem} alt={`Foto ilustrativa de ${receita.nome}`} width={1050} height={700} loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <ChefHat aria-hidden className="absolute right-4 top-4 h-12 w-12 text-white/10" />}<Badge className="relative">{receita.tagLabel || "Receita"}</Badge><Badge className="relative bg-brand-yellow text-brand-ink">{unit(receita.marmitas, "marmita", "marmitas")}</Badge></div>
    <CardContent className="flex flex-1 flex-col p-5">
      <h3 id={`${id}-t`} className="text-xl font-extrabold">{receita.nome}</h3>
      <dl className="my-4 grid grid-cols-3 gap-2">{[["Proteína", receita.proteina], ["Vegetal", receita.vegetal], ["Carboidrato", receita.carboidrato]].map(([label, value]) => <div key={label} className="rounded-xl bg-muted p-2.5"><dt className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{label}</dt><dd className="mt-1 text-xs font-semibold leading-tight">{value}</dd></div>)}</dl>
      <div className="mb-3 mt-auto flex gap-4 text-xs text-muted-foreground">{receita.tempoPreparo && <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{receita.tempoPreparo}</span>}{receita.dificuldade && <span className="flex items-center gap-1"><ChefHat className="h-3.5 w-3.5" />{receita.dificuldade}</span>}</div>
      <button type="button" data-tour="marmitas-abrir" aria-expanded={open} aria-controls={id} aria-label={`${open ? "Ocultar" : "Ver"} receita: ${receita.nome}`} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between border-t pt-3 text-sm font-semibold text-primary"><span>{open ? "Ocultar receita" : "Ver receita completa"}</span><ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} /></button>
      {open && <div id={id} role="region" aria-labelledby={`${id}-t`} className="mt-4 space-y-5 text-sm">
        <div><h4 className="mb-2 font-bold">Ingredientes</h4><ul className="list-disc space-y-1 pl-5 text-muted-foreground marker:text-highlight">{receita.ingredientes.map(item => <li key={item}>{item}</li>)}</ul></div>
        <div><h4 className="mb-2 font-bold">Modo de preparo</h4><ol className="space-y-3">{receita.preparo.map((step, index) => <li key={step.titulo} className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{index + 1}</span><div><p className="font-semibold">{step.titulo}</p><p className="mt-0.5 text-muted-foreground">{step.descricao}</p></div></li>)}</ol></div>
        {receita.dicas && <p className="flex gap-2 rounded-xl border border-brand-yellow/30 bg-brand-yellow/10 p-3 text-xs"><Info className="h-4 w-4 shrink-0 text-highlight" />{receita.dicas}</p>}
      </div>}
    </CardContent>
  </Card>;
}

export default function Marmitas() {
  const profileId = useProfile().activeProfile!.id;
  const file = useRef<HTMLInputElement>(null);
  const saved = api.mealPlan.get.useQuery({ profileId });
  const onError = (error: Error) => { toast.error(error.message); };
  const save = api.mealPlan.save.useMutation({ onSuccess: () => { toast.success("Plano salvo."); }, onError });
  const remove = api.mealPlan.remove.useMutation({ onSuccess: () => { toast.success("Plano removido."); }, onError });
  const load = async (picked: File) => {
    try { save.mutate({ profileId, ...parseMealPlan(JSON.parse(await picked.text())) }); }
    catch (error) { toast.error(error instanceof SyntaxError ? "Este arquivo não é um JSON válido." : (error as Error).message); }
  };
  const picker = <input ref={file} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo do plano" onChange={event => { const picked = event.target.files?.[0]; event.target.value = ""; if (picked) void load(picked); }} />;

  if (saved.isLoading) return <div className="page-container"><div className="h-52 animate-pulse rounded-3xl bg-muted" /></div>;
  if (saved.error) return <div className="page-container"><p role="alert">{saved.error.message}</p></div>;
  if (!saved.data) return <div className="page-container"><Card className="border-dashed"><CardContent className="flex min-h-96 flex-col items-center justify-center text-center">{picker}<ChefHat className="mb-5 h-12 w-12 text-highlight" /><h2 className="text-2xl font-extrabold">Nenhum plano neste perfil</h2><p className="mt-2 max-w-md text-muted-foreground">Carregue o arquivo do seu plano de marmitas. Ele fica guardado na sua conta e só você o vê.</p><Button data-tour="marmitas-carregar" className="mt-6" disabled={save.isPending} onClick={() => file.current?.click()}><Upload className="h-4 w-4" /> Carregar plano</Button></CardContent></Card></div>;

  const { title, plan } = saved.data;
  const total = plan.receitas.reduce((sum, item) => sum + item.marmitas, 0);
  const days = Math.floor(total / (plan.marmitasPorDia || 2));
  return <div className="page-container space-y-8">{picker}
    <section className="hero-panel dark"><div className="relative z-10 max-w-2xl"><h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h2>{plan.descricao && <p className="mt-4 text-white/75">{plan.descricao}</p>}<div className="mt-6 flex flex-wrap gap-3"><Badge className="bg-brand-yellow text-brand-ink">{unit(total, "marmita", "marmitas")}</Badge><Badge variant="secondary">{unit(days, "dia", "dias")}</Badge><Badge variant="secondary">{unit(plan.receitas.length, "receita", "receitas")}</Badge></div></div></section>
    {plan.porcao && <section><h3 className="mb-4 text-2xl font-extrabold">Cada marmita</h3><div className="grid grid-cols-3 gap-3">{plan.porcao.map(item => <div key={item.label} className="rounded-2xl border bg-card p-4 text-center"><p className="text-2xl font-extrabold text-emphasis">{item.peso}</p><p className="mt-1 text-sm text-muted-foreground">{item.label}</p></div>)}</div></section>}
    <section data-tour="marmitas-receitas"><h3 className="mb-4 text-2xl font-extrabold">Receitas</h3><div className="grid items-start gap-5 md:grid-cols-2 xl:grid-cols-3">{plan.receitas.map((receita, index) => <RecipeCard key={receita.id ?? index} receita={receita} />)}</div></section>
    {plan.itensNaoCongelar && <section data-tour="marmitas-frescos"><h3 className="flex items-center gap-2 text-2xl font-extrabold"><Leaf className="h-6 w-6 text-highlight" /> Itens frescos</h3><p className="mb-4 mt-1 text-muted-foreground">Não congele. Mantenha na geladeira e prepare na hora.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{plan.itensNaoCongelar.map(item => <div key={item.item} className="rounded-2xl border bg-card p-4 text-sm"><p className="font-semibold">{item.item}</p><p className="mt-1 text-muted-foreground">{item.uso}</p></div>)}</div></section>}
    {plan.condimentos && <section data-tour="marmitas-compras"><h3 className="mb-4 flex items-center gap-2 text-2xl font-extrabold"><ShoppingCart className="h-6 w-6 text-highlight" /> Compras adicionais</h3><div className="grid items-start gap-4 md:grid-cols-3">{plan.condimentos.map(group => <Card key={group.categoria}><CardHeader><CardTitle>{group.categoria}</CardTitle></CardHeader><CardContent><ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">{group.itens.map(item => <li key={item}>{item}</li>)}</ul></CardContent></Card>)}</div></section>}
    {plan.dicasCongelamento && <section><h3 className="mb-4 flex items-center gap-2 text-2xl font-extrabold"><Snowflake className="h-6 w-6 text-highlight" /> Dicas de congelamento</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{plan.dicasCongelamento.map(item => <div key={item.titulo} className="rounded-2xl border bg-card p-4 text-sm"><p className="font-semibold">{item.titulo}</p><p className="mt-1 leading-relaxed text-muted-foreground">{item.descricao}</p></div>)}</div></section>}
    <div data-tour="marmitas-plano" className="flex flex-wrap gap-3"><Button variant="outline" disabled={save.isPending} onClick={() => file.current?.click()}><Upload className="h-4 w-4" /> Trocar plano</Button><Button variant="ghost" className="text-destructive" disabled={remove.isPending} onClick={() => { if (window.confirm("Remover o plano deste perfil?")) remove.mutate({ profileId }); }}><Trash2 className="h-4 w-4" /> Remover</Button></div>
  </div>;
}
