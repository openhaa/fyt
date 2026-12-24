-- Dados do relógio e da balança que chegam todo dia do Apple Saúde.
alter table public.activity_logs
  add column hrv_ms double precision check (hrv_ms > 0),
  add column respiratory_rate double precision check (respiratory_rate > 0);

alter table public.body_measurements
  add column source text not null default 'manual' check (source in ('manual','apple_health'));
create unique index body_measurements_apple_uq on public.body_measurements (profile_id, recorded_at) where source = 'apple_health';

-- Um dia pode ter vários trechos de sono, inclusive de dia. sleep_date é o dia em que a pessoa acordou.
create table public.sleep_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  source text not null default 'apple_health' check (source in ('manual','apple_health')),
  sleep_date date not null,
  started_at bigint not null check (started_at > 0),
  ended_at bigint not null,
  deep_minutes double precision not null default 0 check (deep_minutes >= 0),
  core_minutes double precision not null default 0 check (core_minutes >= 0),
  rem_minutes double precision not null default 0 check (rem_minutes >= 0),
  -- Sono registrado sem fases.
  unspecified_minutes double precision not null default 0 check (unspecified_minutes >= 0),
  awake_minutes double precision not null default 0 check (awake_minutes >= 0),
  min_heart_rate integer check (min_heart_rate > 0),
  average_heart_rate integer check (average_heart_rate > 0),
  hrv_ms double precision check (hrv_ms > 0),
  respiratory_rate double precision check (respiratory_rate > 0),
  wrist_temperature_c double precision,
  created_at timestamptz not null default now(),
  check (ended_at > started_at),
  unique (profile_id, source, started_at),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index sleep_sessions_recent_idx on public.sleep_sessions (profile_id, sleep_date desc);
create index sleep_sessions_user_idx on public.sleep_sessions (user_id);

alter table public.sleep_sessions enable row level security;
revoke all on public.sleep_sessions from anon, authenticated;
grant select, insert, update, delete on public.sleep_sessions to authenticated;
create policy "sleep_sessions: somente o dono" on public.sleep_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Recebe os valores como vêm do Apple Saúde e converte aqui, para a rotina diária não fazer contas.
-- p_days: [{"date":"2026-01-31","steps":1000.4,"distance_m":..., ...}]
-- p_sleep: [{"date","start_at","end_at","stages":{"core":segundos,...},"vitals":{...}}]
-- Pode rodar quantas vezes for preciso: atualiza os mesmos dias, sem duplicar nem apagar o que não veio.
-- Só a rotina de cópia a executa: nenhum usuário do aplicativo tem permissão.
create function public.sync_apple_health(p_profile_id bigint, p_days jsonb, p_sleep jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v_user uuid; v_zone constant text := 'America/Sao_Paulo'; v_days integer; v_body integer; v_sleep integer;
begin
  select user_id into strict v_user from public.profiles where id = p_profile_id;

  -- Um trecho reenviado pode voltar com outro horário de início: sai o antigo, entra o novo.
  delete from public.sleep_sessions s using jsonb_array_elements(coalesce(p_sleep, '[]')) x
    where s.profile_id = p_profile_id and s.source = 'apple_health'
      and s.started_at < extract(epoch from (x ->> 'end_at')::timestamptz) * 1000
      and s.ended_at > extract(epoch from (x ->> 'start_at')::timestamptz) * 1000;
  insert into public.sleep_sessions (user_id, profile_id, sleep_date, started_at, ended_at, deep_minutes, core_minutes,
    rem_minutes, unspecified_minutes, awake_minutes, min_heart_rate, average_heart_rate, hrv_ms, respiratory_rate, wrist_temperature_c)
  select v_user, p_profile_id, (x ->> 'date')::date,
    (extract(epoch from (x ->> 'start_at')::timestamptz) * 1000)::bigint, (extract(epoch from (x ->> 'end_at')::timestamptz) * 1000)::bigint,
    coalesce((x #>> '{stages,deep}')::float8, 0) / 60, coalesce((x #>> '{stages,core}')::float8, 0) / 60,
    coalesce((x #>> '{stages,rem}')::float8, 0) / 60, coalesce((x #>> '{stages,asleep}')::float8, 0) / 60,
    coalesce((x #>> '{stages,awake}')::float8, 0) / 60,
    round((x #>> '{vitals,heart_rate_bpm,min}')::numeric), round((x #>> '{vitals,heart_rate_bpm,avg}')::numeric),
    (x #>> '{vitals,hrv_sdnn_ms,avg}')::float8, (x #>> '{vitals,respiratory_rate,avg}')::float8,
    (x #>> '{vitals,wrist_temperature_c}')::float8
  from jsonb_array_elements(coalesce(p_sleep, '[]')) x;
  get diagnostics v_sleep = row_count;

  insert into public.activity_logs as a (user_id, profile_id, recorded_at, source, steps, active_calories, exercise_minutes,
    stand_hours, distance_km, resting_heart_rate, average_heart_rate, max_heart_rate, hrv_ms, respiratory_rate, vo2_max, sleep_hours, notes)
  select v_user, p_profile_id, (extract(epoch from (d.date + time '12:00') at time zone v_zone) * 1000)::bigint, 'apple_health',
    round(d.steps), d.active_energy_kcal, round(d.exercise_minutes), round(d.stand_hours), d.distance_m / 1000,
    round(d.resting_heart_rate), round(d.heart_rate_avg), round(d.heart_rate_max), d.hrv_ms, d.respiratory_rate, d.vo2_max,
    (select sum(s.deep_minutes + s.core_minutes + s.rem_minutes + s.unspecified_minutes) / 60 from public.sleep_sessions s
      where s.profile_id = p_profile_id and s.sleep_date = d.date),
    'Copiado do Apple Saúde.'
  from jsonb_to_recordset(coalesce(p_days, '[]')) as d(date date, steps numeric, active_energy_kcal float8, exercise_minutes numeric,
    stand_hours numeric, distance_m float8, resting_heart_rate numeric, heart_rate_avg numeric, heart_rate_max numeric,
    hrv_ms float8, respiratory_rate float8, vo2_max float8)
  on conflict (profile_id, source, recorded_at) do update set
    steps = coalesce(excluded.steps, a.steps), active_calories = coalesce(excluded.active_calories, a.active_calories),
    exercise_minutes = coalesce(excluded.exercise_minutes, a.exercise_minutes), stand_hours = coalesce(excluded.stand_hours, a.stand_hours),
    distance_km = coalesce(excluded.distance_km, a.distance_km), resting_heart_rate = coalesce(excluded.resting_heart_rate, a.resting_heart_rate),
    average_heart_rate = coalesce(excluded.average_heart_rate, a.average_heart_rate), max_heart_rate = coalesce(excluded.max_heart_rate, a.max_heart_rate),
    hrv_ms = coalesce(excluded.hrv_ms, a.hrv_ms), respiratory_rate = coalesce(excluded.respiratory_rate, a.respiratory_rate),
    vo2_max = coalesce(excluded.vo2_max, a.vo2_max), sleep_hours = coalesce(excluded.sleep_hours, a.sleep_hours);
  get diagnostics v_days = row_count;

  -- Peso digitado à mão no mesmo dia tem prioridade.
  insert into public.body_measurements as m (user_id, profile_id, recorded_at, source, weight_kg, bmi, body_fat_pct, fat_mass_kg, notes)
  select v_user, p_profile_id, t.recorded_at, 'apple_health', round(d.weight_kg, 2), round(d.bmi, 1), round(d.body_fat_fraction * 100, 1),
    round(d.weight_kg * d.body_fat_fraction, 1), 'Copiado do Apple Saúde.'
  from jsonb_to_recordset(coalesce(p_days, '[]')) as d(date date, weight_kg numeric, bmi numeric, body_fat_fraction numeric),
    lateral (select (extract(epoch from (d.date + time '12:00') at time zone v_zone) * 1000)::bigint as recorded_at) t
  where d.weight_kg is not null and not exists (select 1 from public.body_measurements x
    where x.profile_id = p_profile_id and x.source = 'manual' and x.weight_kg is not null
      and (to_timestamp(x.recorded_at / 1000.0) at time zone v_zone)::date = d.date)
  on conflict (profile_id, recorded_at) where source = 'apple_health' do update set
    weight_kg = excluded.weight_kg, bmi = coalesce(excluded.bmi, m.bmi), body_fat_pct = coalesce(excluded.body_fat_pct, m.body_fat_pct),
    fat_mass_kg = coalesce(excluded.fat_mass_kg, m.fat_mass_kg);
  get diagnostics v_body = row_count;
  return jsonb_build_object('days', v_days, 'sleep', v_sleep, 'body', v_body);
end $$;
revoke all on function public.sync_apple_health(bigint, jsonb, jsonb) from public, anon, authenticated;

-- Completa import_backup com o que esta migração criou. O aplicativo a chama logo depois, com o mesmo arquivo.
create function public.import_backup_sleep(p_backup jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_entry jsonb; v_profile bigint; v_n integer; v_total integer := 0;
begin
  for v_entry in select value from jsonb_array_elements(p_backup -> 'profiles') loop
    select id into v_profile from public.profiles where user_id = (select auth.uid()) and name = btrim(v_entry #>> '{profile,name}');
    continue when not found;
    insert into public.sleep_sessions (profile_id, source, sleep_date, started_at, ended_at, deep_minutes, core_minutes, rem_minutes,
      unspecified_minutes, awake_minutes, min_heart_rate, average_heart_rate, hrv_ms, respiratory_rate, wrist_temperature_c)
    select v_profile, s.source, s.sleep_date, s.started_at, s.ended_at, s.deep_minutes, s.core_minutes, s.rem_minutes,
      s.unspecified_minutes, s.awake_minutes, s.min_heart_rate, s.average_heart_rate, s.hrv_ms, s.respiratory_rate, s.wrist_temperature_c
    from jsonb_populate_recordset(null::public.sleep_sessions, coalesce(v_entry -> 'sleep', '[]')) s
    on conflict (profile_id, source, started_at) do nothing;
    get diagnostics v_n = row_count; v_total := v_total + v_n;
    update public.activity_logs a set hrv_ms = coalesce(a.hrv_ms, b.hrv_ms), respiratory_rate = coalesce(a.respiratory_rate, b.respiratory_rate)
    from jsonb_populate_recordset(null::public.activity_logs, coalesce(v_entry -> 'activity', '[]')) b
    where a.profile_id = v_profile and a.source = b.source and a.recorded_at = b.recorded_at
      and (b.hrv_ms is not null or b.respiratory_rate is not null);
  end loop;
  return v_total;
end $$;
revoke all on function public.import_backup_sleep(jsonb) from public, anon;
grant execute on function public.import_backup_sleep(jsonb) to authenticated;
