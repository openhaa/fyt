import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/saude/shared";
import { formatDay } from "@shared/health";
import { calendarDays, stockLeft, stockNotices } from "@shared/treatment";
import { AlertTriangle, Package, Pencil, Plus } from "lucide-react";
import { dayOf, number, plural, type Edit, type TreatmentData } from "./shared";

export default function Estoque({ data, now, onEdit }: { data: TreatmentData; now: number; onEdit: Edit }) {
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-2xl text-sm text-muted-foreground">Cada aplicação ligada a um item desconta sozinha. Informe o volume do rótulo para ver a dose em unidades da seringa.</p><Button data-tour="est-novo" onClick={() => onEdit({ type: "stock" })}><Plus className="h-4 w-4" /> Caneta ou frasco</Button></div>
    {data.stock.length ? <div className="grid gap-4 lg:grid-cols-2">{data.stock.map(item => {
      const left = stockLeft(item, data.doses), notices = stockNotices(item, left.units, now);
      return <Card key={item.id} data-tour="est-item" className={left.units === 0 ? "opacity-65" : ""}><CardHeader><div className="flex items-start justify-between gap-3"><div className="min-w-0"><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5 shrink-0 text-primary" /> {item.medication}</CardTitle><p className="mt-1 text-sm text-muted-foreground">{number(item.doseMg)} mg{item.volumeMl ? ` em ${number(item.volumeMl)} mL` : ""}{item.lot && ` · lote ${item.lot}`}{item.expiresOn && ` · validade ${formatDay(item.expiresOn)}`}</p></div><Button size="icon" variant="ghost" aria-label={`Editar ${item.medication}`} onClick={() => onEdit({ type: "stock", item })}><Pencil className="h-4 w-4" /></Button></div></CardHeader>
        <CardContent className="space-y-3"><p className="text-3xl font-extrabold">{item.split ? `${number(left.mg)} mg` : left.units} <span className="text-sm font-medium text-muted-foreground">{item.split ? `restantes, em ${plural(left.units, "frasco", "frascos")} de ${item.quantity}` : `de ${item.quantity} restantes`}</span></p>
          {item.split && left.units > 0 && <Alert><AlertTriangle className="h-4 w-4" /><AlertDescription>{left.openedAt ? `Frasco em uso aberto em ${dayOf(left.openedAt)}, há ${plural(calendarDays(left.openedAt, now), "dia", "dias")}. ` : ""}Muitos frascos são de dose única, e reabrir pode contaminar. Confira na bula e com o médico.</AlertDescription></Alert>}
          {notices.map(text => <Alert key={text} variant={text.startsWith("Vencido") ? "destructive" : "default"}><AlertTriangle className="h-4 w-4" /><AlertDescription>{text}</AlertDescription></Alert>)}
          {item.notes && <p className="text-sm text-muted-foreground">{item.notes}</p>}</CardContent></Card>;
    })}</div> : <Empty>Nada no estoque. Cadastre as canetas ou frascos que você tem para acompanhar quanto resta e a validade.</Empty>}
  </div>;
}
