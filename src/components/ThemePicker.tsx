import { setTheme, useThemeChoice, type ThemeChoice } from "@/lib/theme";
import { Monitor, Moon, Sun } from "lucide-react";

const options: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

export default function ThemePicker({ name }: { name: string }) {
  const choice = useThemeChoice();
  return <fieldset className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
    <legend className="sr-only">Aparência</legend>
    {options.map(({ value, label, icon: Icon }) => <label key={value} className="flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-muted-foreground transition hover:text-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring">
      <input type="radio" name={name} value={value} checked={choice === value} onChange={() => setTheme(value)} className="sr-only" aria-label={value === "system" ? "Automático" : label} />
      <Icon aria-hidden className="h-4 w-4" />{label}
    </label>)}
  </fieldset>;
}
