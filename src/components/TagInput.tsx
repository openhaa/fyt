import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { addTag, hasTag, MAX_TAG_LENGTH, MAX_TAGS, removeTag } from "@shared/tags";
import { Plus, Tag, X } from "lucide-react";
import { useRef, useState } from "react";

type Props = { id: string; tags: string[]; known: string[]; placeholder?: string; disabled?: boolean; onChange: (tags: string[]) => void };

const PENDING = "tag-pendente";
/** Tags do campo mais o texto digitado e ainda não incluído. Para usar no envio do formulário. */
export function withPending(form: HTMLFormElement, tags: string[], known: string[]) {
  return String(new FormData(form).get(PENDING) ?? "").split(",").reduce((list, item) => addTag(list, item, known), tags);
}

/** Campo de tags: Enter ou vírgula inclui, e as tags já usadas viram botões. */
export default function TagInput({ id, tags, known, placeholder, disabled, onChange }: Props) {
  const [text, setText] = useState("");
  const add = (value: string) => {
    const next = value.split(",").reduce((list, item) => addTag(list, item, known), tags);
    if (next !== tags) onChange(next);
    setText("");
  };
  const latest = useRef(add);
  latest.current = add;
  const ideas = known.filter(item => !hasTag(tags, item)).slice(0, 8), full = tags.length >= MAX_TAGS;
  return <div className="space-y-2 pt-1">
    {tags.length > 0 && <ul className="flex flex-wrap gap-2" aria-label="Tags escolhidas">{tags.map(tag => <li key={tag} className="max-w-full"><button type="button" disabled={disabled} aria-label={`Remover a tag ${tag}`} onClick={() => onChange(removeTag(tags, tag))} className="flex min-h-9 max-w-full items-center gap-1.5 rounded-lg border border-primary/50 bg-primary/10 px-3 text-sm font-semibold"><span className="truncate">{tag}</span><X aria-hidden className="h-3.5 w-3.5 shrink-0" /></button></li>)}</ul>}
    <Input id={id} name={PENDING} value={text} disabled={disabled || full} maxLength={MAX_TAG_LENGTH} placeholder={full ? `Limite de ${MAX_TAGS} tags` : placeholder} autoComplete="off" enterKeyHint="done"
      onChange={event => event.target.value.includes(",") ? add(event.target.value) : setText(event.target.value)}
      onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); add(text); } }}
      // Sair do campo inclui o texto. A espera deixa o toque em um botão terminar antes de a tela mudar de altura.
      onBlur={event => { const field = event.currentTarget; window.setTimeout(() => { if (field.value.trim() && document.activeElement !== field) latest.current(field.value); }, 200); }} />
    {!full && ideas.length > 0 && <div className="flex flex-wrap gap-2" role="group" aria-label="Sugestões de tags">{ideas.map(item => <button key={item} type="button" disabled={disabled} aria-label={`Incluir a tag ${item}`} onClick={() => onChange(addTag(tags, item, known))} className="flex min-h-9 max-w-full items-center gap-1 rounded-lg border border-dashed px-3 text-sm text-muted-foreground transition hover:bg-muted"><Plus aria-hidden className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{item}</span></button>)}</div>}
  </div>;
}

export function TagBadges({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return <ul className="flex min-w-0 flex-wrap gap-1.5" aria-label="Tags">{tags.map(tag => <li key={tag} className="max-w-full"><Badge variant="outline" className="max-w-full border-primary/40 bg-primary/10"><Tag aria-hidden /><span className="truncate">{tag}</span></Badge></li>)}</ul>;
}
