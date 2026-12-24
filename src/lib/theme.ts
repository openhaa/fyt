import { useSyncExternalStore } from "react";

/** A escolha vale para o aparelho, não para a conta. `public/tema.js` lê a mesma chave antes de o app abrir. */
const KEY = "fyt-theme";
export type ThemeChoice = "light" | "dark" | "system";

const system = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function read(): ThemeChoice {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "system") return saved;
  } catch { /* sem armazenamento local, vale o modo escuro */ }
  return "dark";
}

let choice = read();
const isDark = () => choice === "dark" || (choice === "system" && system.matches);

function apply() {
  document.documentElement.classList.toggle("dark", isDark());
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", isDark() ? "#0B0A14" : "#F4F1FB");
  listeners.forEach(listener => listener());
}

system.addEventListener("change", apply);
window.addEventListener("storage", event => { if (event.key === KEY || event.key === null) { choice = read(); apply(); } });

export function setTheme(next: ThemeChoice) {
  choice = next;
  try { localStorage.setItem(KEY, next); } catch { /* vale só até fechar */ }
  apply();
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const useThemeChoice = () => useSyncExternalStore(subscribe, () => choice);
export const useIsDark = () => useSyncExternalStore(subscribe, isDark);
