// Avisos do dia da aplicação, com o aplicativo fechado.
// GET devolve a chave pública, que o navegador usa para se inscrever. POST é chamado pelo agendamento do banco
// (supabase/lembretes.sql) e só aceita quem apresenta o segredo.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Falta configurar ${name}`);
  return value;
};
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, OPTIONS" };

type Due = { plan_id: number; local_day: string; body: string; subscription_id: number; endpoint: string; p256dh: string; auth: string };

async function same(a: string, b: string) {
  const digest = async (text: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, value, i) => diff | (value ^ y[i]), 0) === 0;
}

async function send() {
  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  webpush.setVapidDetails("https://fyt.ynfra.pro", env("VAPID_PUBLIC_KEY"), env("VAPID_PRIVATE_KEY"));
  const { data, error } = await db.rpc("due_dose_reminders");
  if (error) throw error;
  let sent = 0, failed = 0;
  const reached = new Map<number, string>();
  await Promise.all((data as Due[]).map(async item => {
    try {
      await webpush.sendNotification({ endpoint: item.endpoint, keys: { p256dh: item.p256dh, auth: item.auth } }, JSON.stringify({ body: item.body }), { TTL: 12 * 3600, urgency: "high", timeout: 10_000 });
      sent += 1;
      reached.set(item.plan_id, item.local_day);
    } catch (cause) {
      failed += 1;
      const status = (cause as { statusCode?: number }).statusCode;
      console.error("Aviso não entregue", status ?? "sem resposta");
      // O aparelho cancelou a inscrição: não adianta insistir.
      if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("id", item.subscription_id);
    }
  }));
  // Só marca o dia quando ao menos um aparelho recebeu; senão, a próxima rodada tenta de novo.
  for (const [id, day] of reached) {
    const { error: marked } = await db.from("treatment_plans").update({ last_reminded_on: day }).eq("id", id);
    if (marked) throw marked;
  }
  return { sent, failed };
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    if (request.method === "GET") return Response.json({ publicKey: env("VAPID_PUBLIC_KEY") }, { headers: cors });
    if (request.method !== "POST" || !(await same(request.headers.get("x-lembretes-segredo") ?? "", env("LEMBRETES_SEGREDO")))) return new Response("Não autorizado", { status: 401 });
    return Response.json(await send());
  } catch (cause) {
    console.error((cause as Error).message);
    return new Response("Erro", { status: 500, headers: cors });
  }
});
