-- Operações que precisam gravar várias tabelas de uma vez.
-- Todas rodam com as permissões de quem chama (security invoker): as regras de acesso continuam valendo.

create or replace function public.insert_exercise(p_session_id bigint, p_exercise jsonb, p_sets jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_id bigint;
begin
  insert into public.workout_exercises (
    session_id, exercise_key, name, muscle_group, equipment, video_url, "position", planned_sets, planned_reps,
    planned_rest_seconds, metric_type, status, skip_reason, skip_notes, pain_before, pain_after)
  select p_session_id, e.exercise_key, e.name, e.muscle_group, e.equipment, e.video_url, coalesce(e."position", 0),
    coalesce(e.planned_sets, 1), e.planned_reps, coalesce(e.planned_rest_seconds, 60), coalesce(e.metric_type, 'weight_reps'),
    coalesce(e.status, 'pending'), e.skip_reason, e.skip_notes, e.pain_before, e.pain_after
  from jsonb_populate_record(null::public.workout_exercises, p_exercise) e
  returning id into v_id;

  insert into public.exercise_sets (
    workout_exercise_id, set_number, planned_reps, completed_reps, weight_kg, duration_seconds, distance_meters,
    incline_pct, speed_kmh, rpe, completed, completed_at, notes)
  select v_id, s.set_number, s.planned_reps, s.completed_reps, s.weight_kg, s.duration_seconds, s.distance_meters,
    s.incline_pct, s.speed_kmh, s.rpe, coalesce(s.completed, false), s.completed_at, s.notes
  from jsonb_populate_recordset(null::public.exercise_sets, coalesce(p_sets, '[]'::jsonb)) s;
  return v_id;
end $$;

create or replace function public.create_workout(p_session jsonb, p_exercises jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_id bigint; v_item jsonb;
begin
  if jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) = 0 then
    raise exception 'O treino precisa de ao menos um exercício';
  end if;
  insert into public.workout_sessions (
    profile_id, title, location, equipment_notes, planned_duration_minutes, status, focus, pre_glucose_mg_dl,
    pre_systolic_bp, pre_diastolic_bp, shoulder_pain_left_before, shoulder_pain_right_before, notes)
  select s.profile_id, s.title, s.location, s.equipment_notes, s.planned_duration_minutes, 'planned', s.focus,
    s.pre_glucose_mg_dl, s.pre_systolic_bp, s.pre_diastolic_bp, s.shoulder_pain_left_before,
    s.shoulder_pain_right_before, s.notes
  from jsonb_populate_record(null::public.workout_sessions, p_session) s
  returning id into v_id;
  for v_item in select value from jsonb_array_elements(p_exercises) loop
    perform public.insert_exercise(v_id, v_item -> 'exercise', v_item -> 'sets');
  end loop;
  return v_id;
end $$;

create or replace function public.replace_exercise(
  p_session_id bigint, p_original_id bigint, p_reason text, p_notes text, p_replacement jsonb, p_sets jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_original public.workout_exercises; v_new bigint;
begin
  select * into v_original from public.workout_exercises
    where id = p_original_id and session_id = p_session_id for update;
  if not found then raise exception 'Exercício original não pertence ao treino'; end if;
  if v_original.status in ('completed', 'skipped') then raise exception 'Este exercício já foi encerrado'; end if;
  update public.workout_exercises set status = 'skipped',
    skip_reason = case when p_reason = 'preference' then 'other' else p_reason end,
    skip_notes = coalesce(nullif(p_notes, ''), 'Substituído durante a sessão')
    where id = p_original_id;
  v_new := public.insert_exercise(p_session_id,
    p_replacement || jsonb_build_object('position', v_original."position", 'status', 'pending'), p_sets);
  insert into public.exercise_substitutions (
    session_id, original_workout_exercise_id, replacement_workout_exercise_id, reason, notes, replaced_at)
  values (p_session_id, p_original_id, v_new, p_reason, nullif(p_notes, ''), (extract(epoch from now()) * 1000)::bigint);
  return v_new;
end $$;

create or replace function public.start_fast(p_fast jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_fast public.fasting_sessions := jsonb_populate_record(null::public.fasting_sessions, p_fast); v_id bigint;
begin
  update public.fasting_sessions set status = 'cancelled',
    ended_at = (extract(epoch from now()) * 1000)::bigint, end_reason = 'Substituído por novo jejum'
    where profile_id = v_fast.profile_id and status = 'active';
  insert into public.fasting_sessions (
    profile_id, protocol, goal, planned_hours, started_at, planned_end_at, pre_glucose_mg_dl, trained_during_fast, notes)
  values (v_fast.profile_id, v_fast.protocol, coalesce(v_fast.goal, 'adaptation'), v_fast.planned_hours, v_fast.started_at,
    v_fast.planned_end_at, v_fast.pre_glucose_mg_dl, coalesce(v_fast.trained_during_fast, false), v_fast.notes)
  returning id into v_id;
  return v_id;
end $$;

-- Importa um backup do aplicativo (versão 1, do site antigo, ou versão 2).
-- Perfis com o mesmo nome são unidos e registros já existentes não são duplicados,
-- então é seguro importar os arquivos de vários aparelhos, ou o mesmo arquivo duas vezes.
create or replace function public.import_backup(p_backup jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_entry jsonb; v_item jsonb; v_child jsonb; v_map jsonb; v_name text; v_profile bigint; v_session bigint; v_new bigint;
  v_n integer; v_profiles integer := 0; v_measurements integer := 0; v_activity integer := 0; v_goals integer := 0;
  v_workouts integer := 0; v_fasts integer := 0; v_achievements integer := 0;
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
  end loop;
  return jsonb_build_object('profiles', v_profiles, 'measurements', v_measurements, 'activity', v_activity,
    'goals', v_goals, 'workouts', v_workouts, 'fasts', v_fasts, 'achievements', v_achievements);
end $$;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.insert_exercise(bigint, jsonb, jsonb), public.create_workout(jsonb, jsonb),
  public.replace_exercise(bigint, bigint, text, text, jsonb, jsonb), public.start_fast(jsonb),
  public.import_backup(jsonb) to authenticated;
