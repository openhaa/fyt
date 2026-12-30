-- Duas etapas e nome dos documentos.

-- Verdadeiro quando a conta não usa duas etapas ou quando esta sessão já passou pelo código.
-- Roda como dono do banco porque o usuário não lê auth.mfa_factors; só responde sobre quem pergunta.
create function public.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke all on function public.mfa_ok() from public, anon;
grant execute on function public.mfa_ok() to authenticated;

-- Documentos: o arquivo é guardado em <usuário>/<perfil>/<id>, e o nome fica só aqui.
create table public.health_files (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  name text not null check (length(name) between 1 and 255),
  created_at timestamptz not null default now(),
  unique (profile_id, name),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index health_files_profile_idx on public.health_files (profile_id, user_id);
create index health_files_user_idx on public.health_files (user_id);
alter table public.health_files enable row level security;
revoke all on public.health_files from anon, authenticated;
grant select, insert, update, delete on public.health_files to authenticated;
create policy "health_files: somente o dono" on public.health_files for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Regra restritiva: soma-se à do dono em todas as tabelas. Tabela nova precisa ganhar a sua (supabase/tests confere).
do $$ declare t text; begin
  for t in select c.relname from pg_catalog.pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' loop
    execute format('create policy %I on public.%I as restrictive for all to authenticated using ((select public.mfa_ok())) with check ((select public.mfa_ok()))', t || ': duas etapas', t);
  end loop;
end $$;
create policy "saude: duas etapas" on storage.objects as restrictive for all to authenticated
  using (bucket_id <> 'saude' or (select public.mfa_ok())) with check (bucket_id <> 'saude' or (select public.mfa_ok()));
