import { createClient } from "@supabase/supabase-js";

// Lido antes de criar o cliente, que consome e limpa o endereço.
const hash = new URLSearchParams(window.location.hash.slice(1));
/** Convite e recuperação chegam por link de e-mail e pedem a criação de uma senha. */
export const needsPassword = hash.get("type") === "invite" || hash.get("type") === "recovery";
export const linkFailed = hash.has("error");

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
