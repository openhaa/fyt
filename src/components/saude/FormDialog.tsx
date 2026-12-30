import TagInput, { withPending } from "@/components/TagInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Trash2 } from "lucide-react";
import { useState } from "react";

export type Field = {
  key: string; label: string; type?: "text" | "date" | "datetime-local" | "time" | "decimal" | "textarea" | "tags"; required?: boolean; half?: boolean; placeholder?: string;
  options?: Record<string, string>; suggestions?: string[]; maxLength?: number;
};
export type Values = Record<string, string>;
type Props = {
  /** Guia do tutorial que explica este formulário. */
  guide: string; title: string; description: string; fields: Field[]; initial: Values; saving: boolean; onClose: () => void;
  onSave: (values: Values) => void; onRemove?: () => void; onFieldChange?: (key: string, value: string, values: Values) => Values;
};

/** Formulário único do histórico de saúde e do tratamento. */
export default function FormDialog({ guide, title, description, fields, initial, saving, onClose, onSave, onRemove, onFieldChange }: Props) {
  const [values, setValues] = useState(initial);
  const change = (key: string, value: string) => setValues(current => {
    const next = { ...current, [key]: value };
    return onFieldChange?.(key, value, next) ?? next;
  });
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent guide={guide}>
    <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
    <form className="grid grid-cols-2 gap-4" onSubmit={event => { event.preventDefault(); const tags = fields.find(field => field.type === "tags"); onSave(tags ? { ...values, [tags.key]: withPending(event.currentTarget, values[tags.key] ? values[tags.key].split("\n") : [], tags.suggestions ?? []).join("\n") } : values); }}>
      {fields.map(field => {
        const id = `saude-${field.key}`, value = values[field.key] ?? "";
        const common = { id, value, required: field.required, placeholder: field.placeholder, maxLength: field.maxLength };
        return <div key={field.key} className={field.half ? "min-w-0" : "col-span-2 min-w-0"}>
          <Label htmlFor={id}>{field.label}</Label>
          {field.options ? <Select value={value} onValueChange={next => change(field.key, next)}><SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(field.options).map(([key, label]) => <SelectItem key={key} value={key}>{label}</SelectItem>)}</SelectContent></Select>
            : field.type === "tags" ? <TagInput id={id} tags={value ? value.split("\n") : []} known={field.suggestions ?? []} placeholder={field.placeholder} onChange={tags => change(field.key, tags.join("\n"))} />
            : field.type === "textarea" ? <Textarea {...common} rows={4} onChange={event => change(field.key, event.target.value)} />
            : <Input {...common} type={field.type === "date" || field.type === "datetime-local" || field.type === "time" ? field.type : "text"} inputMode={field.type === "decimal" ? "decimal" : undefined} list={field.suggestions && `${id}-lista`} autoComplete="off" onChange={event => change(field.key, event.target.value)} />}
          {field.suggestions && field.type !== "tags" && <datalist id={`${id}-lista`}>{field.suggestions.map(item => <option key={item} value={item} />)}</datalist>}
        </div>;
      })}
      <div data-tour="salvar" className="col-span-2 mt-2 flex gap-2"><Button type="submit" className="flex-1" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</Button>{onRemove && <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" disabled={saving} onClick={() => { if (window.confirm("Excluir este registro?")) onRemove(); }}><Trash2 className="h-4 w-4" /> Excluir</Button>}</div>
    </form>
  </DialogContent></Dialog>;
}
