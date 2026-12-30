import { supabase } from "@/lib/supabase";
import { useSyncExternalStore } from "react";
import { cleanPrefs, mergePrefs, type Prefs } from "./state";

/** Fica em `user_metadata.telas`, que o Supabase já guarda por conta: não precisa de tabela. */
let userId: string | null = null, prefs = cleanPrefs(null), ready = false, queue = Promise.resolve();
const listeners = new Set<() => void>();
const key = () => `fyt-telas:${userId}`;

function put(next: Prefs) {
  prefs = next;
  try { localStorage.setItem(key(), JSON.stringify(next)); } catch { /* vale só até fechar */ }
  listeners.forEach(listener => listener());
}

/** Lê a conta, junta com o aparelho e devolve só se algo mudou. Sem internet, a cópia do aparelho espera a próxima vez. */
async function sync(id: string) {
  if (userId !== id) return;
  const { data } = await supabase.auth.getUser();
  if (userId !== id || data.user?.id !== id) return;
  const saved = cleanPrefs(data.user.user_metadata.telas), merged = mergePrefs(prefs, saved);
  put(merged);
  if (JSON.stringify(merged) !== JSON.stringify(saved)) await supabase.auth.updateUser({ data: { telas: merged } });
}
const enqueue = () => { const id = userId; if (id) queue = queue.then(() => sync(id)).catch(() => undefined); return queue; };

export async function openPrefs(id: string) {
  userId = id; ready = false;
  let local: unknown = null;
  try { local = JSON.parse(localStorage.getItem(key()) ?? "null"); } catch { /* começa vazio */ }
  put(cleanPrefs(local));
  // Espera a conta por pouco tempo, para não repetir no computador o que já foi visto no celular.
  await Promise.race([enqueue(), new Promise(resolve => window.setTimeout(resolve, 3000))]);
  if (userId === id) ready = true;
}
export function closePrefs() { userId = null; ready = false; prefs = cleanPrefs(null); }

export const getPrefs = () => prefs;
export const prefsReady = () => ready;
export function changePrefs(change: (current: Prefs) => Prefs) { put(change(prefs)); void enqueue(); }

export const markSeen = (ids: string[]) => {
  const seen = [...new Set([...prefs.tutorial.seen, ...ids])].sort();
  if (seen.length !== prefs.tutorial.seen.length) changePrefs(current => ({ ...current, tutorial: { ...current.tutorial, seen } }));
};
/** Religar conta como recomeço da escolha, para valer também no outro aparelho. */
export const setTutorialOn = (on: boolean) => changePrefs(current => ({ ...current, tutorial: { ...current.tutorial, off: !on, since: on ? Date.now() : current.tutorial.since } }));
export const restartTutorial = () => changePrefs(current => ({ ...current, tutorial: { since: Date.now(), off: false, seen: [] } }));
export const setHidden = (path: string, hide: boolean) => changePrefs(current => ({ ...current, menu: { at: Date.now(), hidden: hide ? [...new Set([...current.menu.hidden, path])] : current.menu.hidden.filter(item => item !== path) } }));

export const usePrefs = () => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, getPrefs);
