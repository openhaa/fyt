-- Treinos gravados pelo relógio ou por outro aplicativo. Ficam fora de workout_sessions
-- para não mexer no ciclo A/B/C, no XP nem na contagem dos treinos guiados do fyt.
create table public.recorded_workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  source_app text not null default 'Apple Saúde',
  activity text not null,
  title text,
  started_at bigint not null check (started_at > 0),
  duration_seconds integer not null check (duration_seconds >= 0),
  active_calories double precision check (active_calories >= 0),
  distance_km double precision check (distance_km >= 0),
  average_heart_rate integer check (average_heart_rate > 0),
  max_heart_rate integer check (max_heart_rate > 0),
  created_at timestamptz not null default now(),
  unique (profile_id, source_app, started_at),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index recorded_workouts_recent_idx on public.recorded_workouts (profile_id, started_at desc);
create index recorded_workouts_user_idx on public.recorded_workouts (user_id);

alter table public.recorded_workouts enable row level security;
revoke all on public.recorded_workouts from anon, authenticated;
grant select, insert, update, delete on public.recorded_workouts to authenticated;
create policy "recorded_workouts: somente o dono" on public.recorded_workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- p_workouts: [{"start_at","activity","duration_s","energy_kcal","distance_m","avg_hr","max_hr","title","source"}]
-- Mesmas regras de sync_apple_health: repetir atualiza, e só a rotina de cópia executa.
create function public.sync_apple_workouts(p_profile_id bigint, p_workouts jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_user uuid; v_n integer;
begin
  select user_id into strict v_user from public.profiles where id = p_profile_id;
  insert into public.recorded_workouts as r (user_id, profile_id, source_app, activity, title, started_at, duration_seconds,
    active_calories, distance_km, average_heart_rate, max_heart_rate)
  select v_user, p_profile_id, coalesce(w.source, 'Apple Saúde'), w.activity, w.title, (extract(epoch from w.start_at) * 1000)::bigint,
    round(w.duration_s), w.energy_kcal, w.distance_m / 1000, round(w.avg_hr), round(w.max_hr)
  from jsonb_to_recordset(coalesce(p_workouts, '[]')) as w(start_at timestamptz, activity text, duration_s numeric, energy_kcal float8,
    distance_m float8, avg_hr numeric, max_hr numeric, title text, source text)
  on conflict (profile_id, source_app, started_at) do update set
    activity = excluded.activity, title = coalesce(excluded.title, r.title), duration_seconds = excluded.duration_seconds,
    active_calories = coalesce(excluded.active_calories, r.active_calories), distance_km = coalesce(excluded.distance_km, r.distance_km),
    average_heart_rate = coalesce(excluded.average_heart_rate, r.average_heart_rate), max_heart_rate = coalesce(excluded.max_heart_rate, r.max_heart_rate);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function public.sync_apple_workouts(bigint, jsonb) from public, anon, authenticated;

create function public.import_backup_recorded(p_backup jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_n integer;
begin
  insert into public.recorded_workouts (profile_id, source_app, activity, title, started_at, duration_seconds, active_calories,
    distance_km, average_heart_rate, max_heart_rate)
  select p.id, w.source_app, w.activity, w.title, w.started_at, w.duration_seconds, w.active_calories, w.distance_km,
    w.average_heart_rate, w.max_heart_rate
  from jsonb_array_elements(p_backup -> 'profiles') e
    join public.profiles p on p.user_id = (select auth.uid()) and p.name = btrim(e #>> '{profile,name}')
    cross join lateral jsonb_populate_recordset(null::public.recorded_workouts, coalesce(e -> 'recorded_workouts', '[]')) w
  on conflict (profile_id, source_app, started_at) do nothing;
  get diagnostics v_n = row_count;
  update public.body_measurements m set lean_mass_kg = b.lean_mass_kg
  from jsonb_array_elements(p_backup -> 'profiles') e
    join public.profiles p on p.user_id = (select auth.uid()) and p.name = btrim(e #>> '{profile,name}')
    cross join lateral jsonb_populate_recordset(null::public.body_measurements, coalesce(e -> 'measurements', '[]')) b
  where m.profile_id = p.id and m.recorded_at = b.recorded_at and m.lean_mass_kg is null and b.lean_mass_kg is not null;
  return v_n;
end $$;
revoke all on function public.import_backup_recorded(jsonb) from public, anon;
grant execute on function public.import_backup_recorded(jsonb) to authenticated;

-- Massa magra da balança: tudo o que não é gordura. Não é o mesmo que massa muscular.
alter table public.body_measurements add column lean_mass_kg double precision check (lean_mass_kg > 0);

-- Igual à versão anterior, agora com lean_mass_kg.
create or replace function public.sync_apple_health(p_profile_id bigint, p_days jsonb, p_sleep jsonb)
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
  insert into public.body_measurements as m (user_id, profile_id, recorded_at, source, weight_kg, bmi, body_fat_pct, fat_mass_kg, lean_mass_kg, notes)
  select v_user, p_profile_id, t.recorded_at, 'apple_health', round(d.weight_kg, 2), round(d.bmi, 1), round(d.body_fat_fraction * 100, 1),
    round(d.weight_kg * d.body_fat_fraction, 1), round(d.lean_mass_kg, 1), 'Copiado do Apple Saúde.'
  from jsonb_to_recordset(coalesce(p_days, '[]')) as d(date date, weight_kg numeric, bmi numeric, body_fat_fraction numeric, lean_mass_kg numeric),
    lateral (select (extract(epoch from (d.date + time '12:00') at time zone v_zone) * 1000)::bigint as recorded_at) t
  where d.weight_kg is not null and not exists (select 1 from public.body_measurements x
    where x.profile_id = p_profile_id and x.source = 'manual' and x.weight_kg is not null
      and (to_timestamp(x.recorded_at / 1000.0) at time zone v_zone)::date = d.date)
  on conflict (profile_id, recorded_at) where source = 'apple_health' do update set
    weight_kg = excluded.weight_kg, bmi = coalesce(excluded.bmi, m.bmi), body_fat_pct = coalesce(excluded.body_fat_pct, m.body_fat_pct),
    fat_mass_kg = coalesce(excluded.fat_mass_kg, m.fat_mass_kg), lean_mass_kg = coalesce(excluded.lean_mass_kg, m.lean_mass_kg);
  get diagnostics v_body = row_count;
  return jsonb_build_object('days', v_days, 'sleep', v_sleep, 'body', v_body);
end $$;
revoke all on function public.sync_apple_health(bigint, jsonb, jsonb) from public, anon, authenticated;
