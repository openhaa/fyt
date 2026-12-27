-- Tratamento com medicamento aplicado em casa: plano, estoque, aplicações, sintomas e lembrete.
-- Só cria coisas novas: o app publicado antes desta migração continua funcionando depois dela.

create table public.treatment_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  medication text not null check (length(btrim(medication)) between 1 and 120),
  interval_days smallint not null default 7 check (interval_days between 1 and 90),
  -- Próxima etapa definida pelo médico. O app só mostra, nunca sugere.
  next_dose_mg numeric check (next_dose_mg > 0 and next_dose_mg <= 1000),
  next_dose_from date,
  notes text,
  reminder_on boolean not null default false,
  reminder_time time not null default '09:00',
  time_zone text not null default 'America/Sao_Paulo' check (length(time_zone) between 1 and 60),
  last_reminded_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index treatment_plans_profile_idx on public.treatment_plans (profile_id, user_id);
create index treatment_plans_user_idx on public.treatment_plans (user_id);
create trigger treatment_plans_touch before update on public.treatment_plans for each row execute function public.touch_updated_at();
alter table public.treatment_plans enable row level security;
revoke all on public.treatment_plans from anon, authenticated;
grant select, insert, update, delete on public.treatment_plans to authenticated;
create policy "treatment_plans: somente o dono" on public.treatment_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.medication_stock (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  medication text not null check (length(btrim(medication)) between 1 and 120),
  dose_mg numeric not null check (dose_mg > 0 and dose_mg <= 1000),
  -- Líquido de cada frasco, como no rótulo. Só com ele o app converte a dose em unidades da seringa.
  volume_ml numeric check (volume_ml > 0 and volume_ml <= 100),
  -- Verdadeiro quando a pessoa tira mais de uma aplicação do mesmo frasco: o que resta passa a ser contado em mg.
  split boolean not null default false,
  -- Quantas unidades (canetas ou frascos) entraram. O que resta é calculado pelas aplicações ligadas a esta linha.
  quantity smallint not null check (quantity between 0 and 500),
  lot text,
  expires_on date,
  out_of_fridge_on date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, profile_id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index medication_stock_profile_idx on public.medication_stock (profile_id, user_id);
create index medication_stock_user_idx on public.medication_stock (user_id);
create trigger medication_stock_touch before update on public.medication_stock for each row execute function public.touch_updated_at();
alter table public.medication_stock enable row level security;
revoke all on public.medication_stock from anon, authenticated;
grant select, insert, update, delete on public.medication_stock to authenticated;
create policy "medication_stock: somente o dono" on public.medication_stock for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.dose_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  stock_id bigint,
  taken_at bigint not null check (taken_at > 0),
  medication text not null check (length(btrim(medication)) between 1 and 120),
  dose_mg numeric not null check (dose_mg > 0 and dose_mg <= 1000),
  site text check (site in ('abdomen_right', 'abdomen_left', 'thigh_right', 'thigh_left', 'arm_right', 'arm_left')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, taken_at),
  foreign key (stock_id, profile_id, user_id) references public.medication_stock (id, profile_id, user_id) on delete set null (stock_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index dose_logs_profile_idx on public.dose_logs (profile_id, user_id);
create index dose_logs_user_idx on public.dose_logs (user_id);
create trigger dose_logs_touch before update on public.dose_logs for each row execute function public.touch_updated_at();
alter table public.dose_logs enable row level security;
revoke all on public.dose_logs from anon, authenticated;
grant select, insert, update, delete on public.dose_logs to authenticated;
create policy "dose_logs: somente o dono" on public.dose_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index dose_logs_stock_idx on public.dose_logs (stock_id);

create table public.symptom_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  recorded_at bigint not null check (recorded_at > 0),
  symptom text not null check (symptom in ('nausea', 'vomiting', 'diarrhea', 'constipation', 'reflux', 'abdominal_pain', 'low_appetite', 'fatigue', 'headache', 'dizziness', 'hypoglycemia', 'hair_loss', 'injection_site', 'other')),
  intensity smallint not null check (intensity between 1 and 3),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, recorded_at, symptom),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index symptom_logs_profile_idx on public.symptom_logs (profile_id, user_id);
create index symptom_logs_user_idx on public.symptom_logs (user_id);
create trigger symptom_logs_touch before update on public.symptom_logs for each row execute function public.touch_updated_at();
alter table public.symptom_logs enable row level security;
revoke all on public.symptom_logs from anon, authenticated;
grant select, insert, update, delete on public.symptom_logs to authenticated;
create policy "symptom_logs: somente o dono" on public.symptom_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Aparelhos que aceitaram receber avisos. Só endereços dos serviços oficiais de notificação são aceitos,
-- para o servidor nunca ser usado para chamar outro site.
create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null check (length(endpoint) <= 2000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
create policy "push_subscriptions: somente o dono" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Quem deve ser avisado agora: no dia da aplicação, a partir da hora escolhida, e uma vez por dia em caso de atraso,
-- por até 4 dias. Só a função "lembretes" executa. O aviso não leva o nome do remédio, porque aparece na tela bloqueada.
create function public.due_dose_reminders(p_now timestamptz default now())
returns table (plan_id bigint, local_day date, body text, subscription_id bigint, endpoint text, p256dh text, auth text)
language sql stable security invoker set search_path = '' as $$
  select t.id, n.day,
    case when (select count(*) from public.profiles x where x.user_id = t.user_id) > 1 then p.name || ': ' else '' end
      || case when n.day = d.due then 'hoje é dia da aplicação.' else 'a aplicação está atrasada. Abra o fyt para ver o que fazer.' end,
    s.id, s.endpoint, s.p256dh, s.auth
  from public.treatment_plans t
  join public.profiles p on p.id = t.profile_id
  join pg_catalog.pg_timezone_names z on z.name = t.time_zone
  cross join lateral (select (p_now at time zone z.name)::date as day, (p_now at time zone z.name)::time as hour) n
  cross join lateral (select (to_timestamp(max(l.taken_at) / 1000.0) at time zone z.name)::date + t.interval_days as due
    from public.dose_logs l where l.profile_id = t.profile_id) d
  join public.push_subscriptions s on s.user_id = t.user_id
  where t.reminder_on and n.hour >= t.reminder_time and n.day between d.due and d.due + least(4, t.interval_days - 1)
    and t.last_reminded_on is distinct from n.day
$$;
revoke all on function public.due_dose_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.due_dose_reminders(timestamptz) to service_role;
grant select on public.profiles, public.dose_logs to service_role;
grant select, update on public.treatment_plans to service_role;
grant select, delete on public.push_subscriptions to service_role;

-- Importação de backup: a parte do tratamento, depois que os perfis já entraram. Repetir o arquivo não duplica nada.
create function public.import_backup_treatment(p_backup jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_entry jsonb; v_t jsonb; v_profile bigint; v_n integer; v_total integer := 0;
begin
  for v_entry in select value from jsonb_array_elements(p_backup -> 'profiles') loop
    v_t := v_entry -> 'treatment';
    continue when jsonb_typeof(v_t) is distinct from 'object';
    select id into v_profile from public.profiles where user_id = (select auth.uid()) and name = btrim(v_entry #>> '{profile,name}');
    continue when not found;

    -- O lembrete volta desligado: cada aparelho precisa autorizar os avisos de novo.
    insert into public.treatment_plans (profile_id, medication, interval_days, next_dose_mg, next_dose_from, notes, reminder_time, time_zone)
    select v_profile, p.medication, coalesce(p.interval_days, 7), p.next_dose_mg, p.next_dose_from, p.notes, coalesce(p.reminder_time, '09:00'), coalesce(p.time_zone, 'America/Sao_Paulo')
    from jsonb_populate_record(null::public.treatment_plans, case when jsonb_typeof(v_t -> 'plan') = 'object' then v_t -> 'plan' end) p
    where p.medication is not null
    on conflict (profile_id) do nothing;
    get diagnostics v_n = row_count; v_total := v_total + v_n;

    -- A data de criação identifica o item do estoque entre arquivos.
    insert into public.medication_stock (profile_id, medication, dose_mg, volume_ml, split, quantity, lot, expires_on, out_of_fridge_on, notes, created_at)
    select v_profile, s.medication, s.dose_mg, s.volume_ml, coalesce(s.split, false), s.quantity, s.lot, s.expires_on, s.out_of_fridge_on, s.notes, coalesce(s.created_at, now())
    from jsonb_populate_recordset(null::public.medication_stock, coalesce(v_t -> 'stock', '[]')) s
    where not exists (select 1 from public.medication_stock x where x.profile_id = v_profile and x.created_at = s.created_at);
    get diagnostics v_n = row_count; v_total := v_total + v_n;

    insert into public.dose_logs (profile_id, stock_id, taken_at, medication, dose_mg, site, notes)
    select v_profile, (select min(x.id) from jsonb_populate_recordset(null::public.medication_stock, coalesce(v_t -> 'stock', '[]')) s
        join public.medication_stock x on x.profile_id = v_profile and x.created_at = s.created_at where s.id = d.stock_id),
      d.taken_at, d.medication, d.dose_mg, d.site, d.notes
    from jsonb_populate_recordset(null::public.dose_logs, coalesce(v_t -> 'doses', '[]')) d
    on conflict (profile_id, taken_at) do nothing;
    get diagnostics v_n = row_count; v_total := v_total + v_n;

    insert into public.symptom_logs (profile_id, recorded_at, symptom, intensity, notes)
    select v_profile, y.recorded_at, y.symptom, y.intensity, y.notes
    from jsonb_populate_recordset(null::public.symptom_logs, coalesce(v_t -> 'symptoms', '[]')) y
    on conflict (profile_id, recorded_at, symptom) do nothing;
    get diagnostics v_n = row_count; v_total := v_total + v_n;
  end loop;
  return v_total;
end $$;
revoke all on function public.import_backup_treatment(jsonb) from public, anon;
grant execute on function public.import_backup_treatment(jsonb) to authenticated;
