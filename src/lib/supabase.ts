import { createClient } from "@supabase/supabase-js";

// Lido antes de criar o cliente, que consome e limpa o endereço.
const hash = new URLSearchParams(window.location.hash.slice(1));
/** Convite e recuperação chegam por link de e-mail e pedem a criação de uma senha. */
export const needsPassword = hash.get("type") === "invite" || hash.get("type") === "recovery";
export const linkFailed = hash.has("error");

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

/** Confere a senha em uma conexão à parte, sem mexer na sessão em uso. */
export async function passwordMatches(email: string, password: string) {
  const probe = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "fyt-confere-senha" } });
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (!error) await probe.auth.signOut({ scope: "local" });
  return error;
}
