-- Agendamento dos avisos. Rodar uma vez no Supabase, depois de publicar a função "lembretes".
-- Antes, guardar no Vault os segredos lembretes_url (endereço da função) e lembretes_segredo (o mesmo valor de LEMBRETES_SEGREDO).
-- Fica fora de migrations/ porque depende de extensões que só existem no Supabase.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('lembretes-de-aplicacao', '*/10 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_url'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-lembretes-segredo', (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_segredo')),
    body := '{}'::jsonb, timeout_milliseconds := 30000)
  -- Sem ninguém para avisar, nem chama a função.
  where exists (select 1 from public.due_dose_reminders());
$$);
