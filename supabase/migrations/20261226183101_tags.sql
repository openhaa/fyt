-- Tags livres nos eventos de saúde e nos treinos. Somam-se aos campos que já existem: nenhum cálculo depende delas.
-- O app publicado antes desta migração continua funcionando depois dela.
alter table public.health_events add column tags text[] not null default '{}'
  check (cardinality(tags) <= 20 and array_position(tags, null) is null);
alter table public.workout_sessions add column tags text[] not null default '{}'
  check (cardinality(tags) <= 20 and array_position(tags, null) is null);
alter table public.recorded_workouts add column tags text[] not null default '{}'
  check (cardinality(tags) <= 20 and array_position(tags, null) is null);

-- Igual à versão anterior, agora com tags.
create or replace function public.create_workout(p_session jsonb, p_exercises jsonb)
returns bigint language plpgsql security invoker set search_path = '' as $$
declare v_id bigint; v_item jsonb;
begin
  if jsonb_typeof(p_exercises) is distinct from 'array' or jsonb_array_length(p_exercises) = 0 then
    raise exception 'O treino precisa de ao menos um exercício';
  end if;
  insert into public.workout_sessions (
    profile_id, title, location, equipment_notes, planned_duration_minutes, status, focus, pre_glucose_mg_dl,
    pre_systolic_bp, pre_diastolic_bp, shoulder_pain_left_before, shoulder_pain_right_before, notes, tags)
  select s.profile_id, s.title, s.location, s.equipment_notes, s.planned_duration_minutes, 'planned', s.focus,
    s.pre_glucose_mg_dl, s.pre_systolic_bp, s.pre_diastolic_bp, s.shoulder_pain_left_before,
    s.shoulder_pain_right_before, s.notes, coalesce(s.tags, '{}')
  from jsonb_populate_record(null::public.workout_sessions, p_session) s
  returning id into v_id;
  for v_item in select value from jsonb_array_elements(p_exercises) loop
    perform public.insert_exercise(v_id, v_item -> 'exercise', v_item -> 'sets');
  end loop;
  return v_id;
end $$;

-- Importação de backup: só as tags, depois que os registros já entraram.
-- Registro que já tem tags fica como está, então repetir o arquivo não desfaz uma edição.
create function public.import_backup_tags(p_backup jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare v_n integer; v_total integer := 0;
begin
  update public.health_events t set tags = b.tags
  from jsonb_array_elements(p_backup -> 'profiles') e
    join public.profiles p on p.user_id = (select auth.uid()) and p.name = btrim(e #>> '{profile,name}')
    cross join lateral jsonb_populate_recordset(null::public.health_events, coalesce(e #> '{health,events}', '[]')) b
  where t.profile_id = p.id and t.event_date = b.event_date and t.category = b.category and t.title = b.title
    and t.tags = '{}' and cardinality(b.tags) > 0;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  update public.workout_sessions t set tags = b.tags
  from jsonb_array_elements(p_backup -> 'profiles') e
    join public.profiles p on p.user_id = (select auth.uid()) and p.name = btrim(e #>> '{profile,name}')
    cross join lateral jsonb_populate_recordset(null::public.workout_sessions, coalesce(e -> 'workouts', '[]')) b
  where t.profile_id = p.id and t.title = b.title and t.created_at = b.created_at
    and t.tags = '{}' and cardinality(b.tags) > 0;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  update public.recorded_workouts t set tags = b.tags
  from jsonb_array_elements(p_backup -> 'profiles') e
    join public.profiles p on p.user_id = (select auth.uid()) and p.name = btrim(e #>> '{profile,name}')
    cross join lateral jsonb_populate_recordset(null::public.recorded_workouts, coalesce(e -> 'recorded_workouts', '[]')) b
  where t.profile_id = p.id and t.source_app = b.source_app and t.started_at = b.started_at
    and t.tags = '{}' and cardinality(b.tags) > 0;
  get diagnostics v_n = row_count; return v_total + v_n;
end $$;
revoke all on function public.import_backup_tags(jsonb) from public, anon;
grant execute on function public.import_backup_tags(jsonb) to authenticated;
