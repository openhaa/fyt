-- Histórico de saúde: ficha, linha do tempo e resultados de exames.
-- Cada linha pertence a um usuário e a um perfil, como nas outras tabelas.

create table public.health_items (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  kind text not null check (kind in ('condition', 'medication', 'allergy', 'surgery', 'family', 'alert')),
  title text not null check (length(btrim(title)) between 1 and 200),
  detail text,
  since text,
  done boolean not null default false,
  "position" integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index health_items_profile_idx on public.health_items (profile_id, user_id);
create index health_items_user_idx on public.health_items (user_id);
create trigger health_items_touch before update on public.health_items for each row execute function public.touch_updated_at();
alter table public.health_items enable row level security;
revoke all on public.health_items from anon, authenticated;
grant select, insert, update, delete on public.health_items to authenticated;
create policy "health_items: somente o dono" on public.health_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.health_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  event_date date not null,
  date_precision text not null default 'day' check (date_precision in ('day', 'month', 'year')),
  category text not null check (category in ('lab', 'imaging', 'cardio', 'sleep', 'procedure', 'consultation', 'prescription', 'certificate', 'occupational', 'dental', 'vaccine', 'diagnosis', 'other')),
  title text not null check (length(btrim(title)) between 1 and 200),
  summary text,
  place text,
  professional text,
  cid text,
  days_off integer check (days_off between 0 and 3650),
  highlight boolean not null default false,
  -- Nomes dos arquivos. O conteúdo fica no armazenamento privado, na pasta do usuário e do perfil.
  documents text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index health_events_profile_idx on public.health_events (profile_id, user_id);
create index health_events_user_idx on public.health_events (user_id);
create trigger health_events_touch before update on public.health_events for each row execute function public.touch_updated_at();
alter table public.health_events enable row level security;
revoke all on public.health_events from anon, authenticated;
grant select, insert, update, delete on public.health_events to authenticated;
create policy "health_events: somente o dono" on public.health_events for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.lab_results (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  collected_on date not null,
  marker text not null check (length(btrim(marker)) between 1 and 80),
  value numeric not null,
  unit text not null default '',
  ref_low numeric,
  ref_high numeric,
  lab text,
  notes text,
  check (ref_low is null or ref_high is null or ref_low <= ref_high),
  unique (profile_id, marker, collected_on),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);
create index lab_results_profile_idx on public.lab_results (profile_id, user_id);
create index lab_results_user_idx on public.lab_results (user_id);
create trigger lab_results_touch before update on public.lab_results for each row execute function public.touch_updated_at();
alter table public.lab_results enable row level security;
revoke all on public.lab_results from anon, authenticated;
grant select, insert, update, delete on public.lab_results to authenticated;
create policy "lab_results: somente o dono" on public.lab_results for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Documentos (PDF e imagem) em área privada. O caminho começa pelo id do usuário: <usuário>/<perfil>/<arquivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('saude', 'saude', false, 20971520, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "saude: somente o dono" on storage.objects for all to authenticated
  using (bucket_id = 'saude' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'saude' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Importação de backup: a parte de saúde. Repetir o mesmo arquivo não duplica nada.
create function public.import_health(p_profile_id bigint, p_health jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_n integer; v_total integer := 0;
begin
  insert into public.health_items (profile_id, kind, title, detail, since, done, "position")
  select p_profile_id, i.kind, i.title, i.detail, i.since, coalesce(i.done, false), coalesce(i."position", 0)
  from jsonb_populate_recordset(null::public.health_items, coalesce(p_health -> 'items', '[]')) i
  where not exists (select 1 from public.health_items x where x.profile_id = p_profile_id and x.kind = i.kind and x.title = i.title);
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  insert into public.health_events (
    profile_id, event_date, date_precision, category, title, summary, place, professional, cid, days_off, highlight, documents)
  select p_profile_id, e.event_date, coalesce(e.date_precision, 'day'), e.category, e.title, e.summary, e.place, e.professional,
    e.cid, e.days_off, coalesce(e.highlight, false), coalesce(e.documents, '{}')
  from jsonb_populate_recordset(null::public.health_events, coalesce(p_health -> 'events', '[]')) e
  where not exists (select 1 from public.health_events x where x.profile_id = p_profile_id and x.event_date = e.event_date
    and x.category = e.category and x.title = e.title);
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  insert into public.lab_results (profile_id, collected_on, marker, value, unit, ref_low, ref_high, lab, notes)
  select p_profile_id, r.collected_on, r.marker, r.value, coalesce(r.unit, ''), r.ref_low, r.ref_high, r.lab, r.notes
  from jsonb_populate_recordset(null::public.lab_results, coalesce(p_health -> 'results', '[]')) r
  on conflict (profile_id, marker, collected_on) do nothing;
  get diagnostics v_n = row_count; return v_total + v_n;
end $$;

-- Igual à versão anterior, com a parte de saúde incluída.
create or replace function public.import_backup(p_backup jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_entry jsonb; v_item jsonb; v_child jsonb; v_map jsonb; v_name text; v_profile bigint; v_session bigint; v_new bigint;
  v_n integer; v_profiles integer := 0; v_measurements integer := 0; v_activity integer := 0; v_goals integer := 0;
  v_workouts integer := 0; v_fasts integer := 0; v_achievements integer := 0; v_health integer := 0;
begin
  if jsonb_typeof(p_backup -> 'profiles') is distinct from 'array' then
    raise exception 'Arquivo de backup não reconhecido';
  end if;
  for v_entry in select value from jsonb_array_elements(p_backup -> 'profiles') loop
    v_name := btrim(v_entry #>> '{profile,name}');
    select id into v_profile from public.profiles where user_id = (select auth.uid()) and name = v_name;
    if not found then
      insert into public.profiles (
        name, birth_date, sex, height_cm, initial_weight_kg, experience, shoulder_pain_left, shoulder_pain_right,
        has_diabetes, has_hypertension, has_shoulder_bursitis, medical_clearance, fasting_professional_clearance,
        medications, notes)
      select v_name, p.birth_date, coalesce(p.sex, 'not_informed'), p.height_cm, p.initial_weight_kg,
        coalesce(p.experience, 'beginner'), coalesce(p.shoulder_pain_left, 0), coalesce(p.shoulder_pain_right, 0),
        coalesce(p.has_diabetes, false), coalesce(p.has_hypertension, false), coalesce(p.has_shoulder_bursitis, false),
        coalesce(p.medical_clearance, false), coalesce(p.fasting_professional_clearance, false), p.medications, p.notes
      from jsonb_populate_record(null::public.profiles,
        (v_entry -> 'profile') || jsonb_build_object('birth_date', nullif(v_entry #>> '{profile,birth_date}', ''))) p
      returning id into v_profile;
      v_profiles := v_profiles + 1;
    end if;

    insert into public.body_measurements (
      profile_id, recorded_at, weight_kg, bmi, body_fat_pct, fat_mass_kg, skeletal_muscle_pct, skeletal_muscle_kg, muscle_mass_pct, 
      muscle_mass_kg, visceral_fat, water_pct, water_kg, metabolism_kcal, obesity_pct, neck_cm, 
      shoulder_cm, chest_cm, waist_cm, left_arm_cm, right_arm_cm, left_forearm_cm, right_forearm_cm, 
      upper_abdomen_cm, lower_abdomen_cm, left_thigh_cm, right_thigh_cm, left_calf_cm, right_calf_cm, 
      hip_cm, notes)
    select v_profile, m.recorded_at, m.weight_kg, m.bmi, m.body_fat_pct, m.fat_mass_kg, m.skeletal_muscle_pct, m.skeletal_muscle_kg, 
      m.muscle_mass_pct, m.muscle_mass_kg, m.visceral_fat, m.water_pct, m.water_kg, m.metabolism_kcal, 
      m.obesity_pct, m.neck_cm, m.shoulder_cm, m.chest_cm, m.waist_cm, m.left_arm_cm, m.right_arm_cm, 
      m.left_forearm_cm, m.right_forearm_cm, m.upper_abdomen_cm, m.lower_abdomen_cm, m.left_thigh_cm, 
      m.right_thigh_cm, m.left_calf_cm, m.right_calf_cm, m.hip_cm, m.notes
    from jsonb_populate_recordset(null::public.body_measurements, coalesce(v_entry -> 'measurements', '[]')) m
    where not exists (select 1 from public.body_measurements x where x.profile_id = v_profile and x.recorded_at = m.recorded_at);
    get diagnostics v_n = row_count; v_measurements := v_measurements + v_n;

    insert into public.activity_logs (
      profile_id, recorded_at, source, steps, active_calories, exercise_minutes, stand_hours, distance_km,
      resting_heart_rate, average_heart_rate, max_heart_rate, sleep_hours, blood_glucose_mg_dl, systolic_bp,
      diastolic_bp, vo2_max, notes)
    select v_profile, a.recorded_at, coalesce(a.source, 'manual'), a.steps, a.active_calories, a.exercise_minutes,
      a.stand_hours, a.distance_km, a.resting_heart_rate, a.average_heart_rate, a.max_heart_rate, a.sleep_hours,
      a.blood_glucose_mg_dl, a.systolic_bp, a.diastolic_bp, a.vo2_max, a.notes
    from jsonb_populate_recordset(null::public.activity_logs, coalesce(v_entry -> 'activity', '[]')) a
    on conflict (profile_id, source, recorded_at) do nothing;
    get diagnostics v_n = row_count; v_activity := v_activity + v_n;

    insert into public.daily_goals (
      profile_id, effective_date, move_calories, exercise_minutes, stand_hours, steps, water_ml, sleep_hours,
      weekly_workout_days, weekly_aerobic_minutes, target_weight_kg, notes)
    select v_profile, g.effective_date, g.move_calories, g.exercise_minutes, g.stand_hours, g.steps, g.water_ml,
      g.sleep_hours, g.weekly_workout_days, g.weekly_aerobic_minutes, g.target_weight_kg, g.notes
    from jsonb_populate_recordset(null::public.daily_goals, coalesce(v_entry -> 'goals', '[]')) g
    on conflict (profile_id, effective_date) do nothing;
    get diagnostics v_n = row_count; v_goals := v_goals + v_n;

    for v_item in select value from jsonb_array_elements(coalesce(v_entry -> 'workouts', '[]')) loop
      -- A data de criação identifica o treino entre arquivos. Se ele já veio sem os exercícios
      -- (exportação antiga), o arquivo completo preenche o que falta.
      select x.id into v_session from public.workout_sessions x where x.profile_id = v_profile
        and x.title = v_item ->> 'title' and x.created_at = (v_item ->> 'created_at')::timestamptz limit 1;
      if found then
        continue when exists (select 1 from public.workout_exercises e where e.session_id = v_session)
          or jsonb_array_length(coalesce(v_item -> 'exercises', '[]')) = 0;
      else
        insert into public.workout_sessions (
          profile_id, title, location, equipment_notes, planned_duration_minutes, started_at, finished_at, status, focus,
          pre_glucose_mg_dl, post_glucose_mg_dl, pre_systolic_bp, pre_diastolic_bp, shoulder_pain_left_before,
          shoulder_pain_right_before, active_calories, average_heart_rate, max_heart_rate, xp_earned, notes, created_at)
        select v_profile, s.title, s.location, s.equipment_notes, s.planned_duration_minutes, s.started_at, s.finished_at,
          -- Treino interrompido na exportação não volta como "em andamento".
          case when s.status in ('planned', 'active') then 'cancelled' else s.status end, s.focus,
          s.pre_glucose_mg_dl, s.post_glucose_mg_dl, s.pre_systolic_bp, s.pre_diastolic_bp, s.shoulder_pain_left_before,
          s.shoulder_pain_right_before, s.active_calories, s.average_heart_rate, s.max_heart_rate,
          coalesce(s.xp_earned, 0), s.notes, coalesce(s.created_at, now())
        from jsonb_populate_record(null::public.workout_sessions, v_item) s
        returning id into v_session;
      end if;
      v_workouts := v_workouts + 1;
      v_map := '{}'::jsonb;
      for v_child in select value from jsonb_array_elements(coalesce(v_item -> 'exercises', '[]')) loop
        v_new := public.insert_exercise(v_session, v_child, v_child -> 'sets');
        v_map := v_map || jsonb_build_object(v_child ->> 'id', v_new);
      end loop;
      insert into public.workout_symptoms (session_id, exercise_id, recorded_at, symptom, intensity, action_taken, notes)
      select v_session, (v_map ->> y.exercise_id::text)::bigint, y.recorded_at, y.symptom, y.intensity, y.action_taken, y.notes
      from jsonb_populate_recordset(null::public.workout_symptoms, coalesce(v_item -> 'symptoms', '[]')) y;
      insert into public.exercise_substitutions (
        session_id, original_workout_exercise_id, replacement_workout_exercise_id, reason, notes, replaced_at)
      select v_session, (v_map ->> u.original_workout_exercise_id::text)::bigint,
        (v_map ->> u.replacement_workout_exercise_id::text)::bigint, u.reason, u.notes, u.replaced_at
      from jsonb_populate_recordset(null::public.exercise_substitutions, coalesce(v_item -> 'substitutions', '[]')) u;
    end loop;

    insert into public.fasting_sessions (
      profile_id, protocol, goal, planned_hours, started_at, planned_end_at, ended_at, status, pre_glucose_mg_dl,
      end_glucose_mg_dl, water_ml, symptoms, end_reason, trained_during_fast, notes)
    select v_profile, f.protocol, coalesce(f.goal, 'adaptation'), f.planned_hours, f.started_at, f.planned_end_at, f.ended_at,
      case when f.status = 'active' then 'cancelled' else f.status end, f.pre_glucose_mg_dl, f.end_glucose_mg_dl,
      coalesce(f.water_ml, 0), f.symptoms,
      case when f.status = 'active' then 'Em andamento na importação' else f.end_reason end,
      coalesce(f.trained_during_fast, false), f.notes
    from jsonb_populate_recordset(null::public.fasting_sessions, coalesce(v_entry -> 'fasts', '[]')) f
    where not exists (select 1 from public.fasting_sessions x where x.profile_id = v_profile and x.started_at = f.started_at);
    get diagnostics v_n = row_count; v_fasts := v_fasts + v_n;

    insert into public.achievements (profile_id, code, title, description, unlocked_at, xp)
    select v_profile, c.code, c.title, c.description, c.unlocked_at, coalesce(c.xp, 0)
    from jsonb_populate_recordset(null::public.achievements, coalesce(v_entry -> 'achievements', '[]')) c
    on conflict (profile_id, code) do nothing;
    get diagnostics v_n = row_count; v_achievements := v_achievements + v_n;

    insert into public.workout_templates (profile_id, name, focus, location, target_duration_minutes, exercise_plan, active)
    select v_profile, t.name, t.focus, t.location, t.target_duration_minutes, t.exercise_plan, coalesce(t.active, true)
    from jsonb_populate_recordset(null::public.workout_templates, coalesce(v_entry -> 'templates', '[]')) t
    where not exists (select 1 from public.workout_templates x where x.profile_id = v_profile and x.name = t.name);

    if jsonb_typeof(v_entry #> '{meal_plan,plan}') = 'object' then
      insert into public.meal_plans (profile_id, title, plan)
      values (v_profile, coalesce(v_entry #>> '{meal_plan,title}', 'Plano de marmitas'), v_entry #> '{meal_plan,plan}')
      on conflict (profile_id) do nothing;
    end if;

    v_health := v_health + public.import_health(v_profile, v_entry -> 'health');
  end loop;
  return jsonb_build_object('profiles', v_profiles, 'measurements', v_measurements, 'activity', v_activity,
    'goals', v_goals, 'workouts', v_workouts, 'fasts', v_fasts, 'achievements', v_achievements, 'health', v_health);
end $$;

revoke all on function public.import_health(bigint, jsonb) from public, anon;
grant execute on function public.import_health(bigint, jsonb) to authenticated;
