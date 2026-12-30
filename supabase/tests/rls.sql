\set ON_ERROR_STOP on
\set QUIET on
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@example.test'), ('00000000-0000-0000-0000-00000000000b', 'b@example.test');

create function pg_temp.ok(p_test text, p_pass boolean) returns void language plpgsql as $$
begin if p_pass is not true then raise exception 'FALHOU: %', p_test; end if; raise notice 'ok - %', p_test; end $$;
create function pg_temp.fails(p_test text, p_sql text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', p_test, sqlerrm; return; end;
  raise exception 'FALHOU: % (deveria ser recusado)', p_test;
end $$;

-- Toda tabela pública tem RLS ligada, e anon não tem acesso a nada.
select pg_temp.ok('RLS ligada em todas as tabelas', not exists (select 1 from pg_class c where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity));
select pg_temp.ok('anon sem permissões em tabelas', not exists (select 1 from pg_class c where relnamespace='public'::regnamespace and relkind='r' and has_table_privilege('anon', c.oid, 'select,insert,update,delete')));
select pg_temp.ok('anon sem execução de funções', not exists (select 1 from pg_proc p where pronamespace='public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')));

set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
insert into public.profiles (name) values ('Pessoa A');
select id as pa from public.profiles \gset
insert into public.body_measurements (profile_id, recorded_at, weight_kg) values (:pa, 1000, 80);
select public.create_workout(jsonb_build_object('profile_id', :pa, 'title', 'Treino A', 'location', 'home'),
  '[{"exercise":{"exercise_key":"x","name":"X","muscle_group":"g","position":0,"planned_rest_seconds":0},"sets":[{"set_number":1},{"set_number":2}]}]') as wa \gset
select id as ea from public.workout_exercises where session_id = :wa \gset
select pg_temp.ok('treino criado com exercício e séries', (select count(*) = 2 from public.exercise_sets where workout_exercise_id = :ea));
select public.start_fast(jsonb_build_object('profile_id', :pa, 'protocol', '14_10', 'planned_hours', 14, 'started_at', 1, 'planned_end_at', 2)) as f1 \gset
select public.start_fast(jsonb_build_object('profile_id', :pa, 'protocol', '16_8', 'planned_hours', 16, 'started_at', 3, 'planned_end_at', 4)) as f2 \gset
select pg_temp.ok('só um jejum ativo por perfil', (select count(*) = 1 from public.fasting_sessions where status = 'active'));
select public.replace_exercise(:wa, :ea, 'preference', '', '{"exercise_key":"y","name":"Y","muscle_group":"g","position":9}', '[{"set_number":1}]') as er \gset
select pg_temp.ok('troca mantém a posição e pula o original', (select e."position" = 0 and e.status = 'pending' from public.workout_exercises e where id = :er) and (select status = 'skipped' and skip_reason = 'other' from public.workout_exercises where id = :ea));
select pg_temp.fails('troca repetida', format('select public.replace_exercise(%s, %s, ''pain'', null, ''{}'', ''[]'')', :wa, :ea));
insert into public.lab_results (profile_id, collected_on, marker, value) values (:pa, '2026-01-10', 'glicose', 90);
select pg_temp.ok('treino sem tags continua aceito', (select tags = '{}' from public.workout_sessions where id = :wa));
select public.create_workout(jsonb_build_object('profile_id', :pa, 'title', 'Com tags', 'location', 'home', 'tags', '["Viagem","Em jejum"]'::jsonb), '[{"exercise":{"exercise_key":"x","name":"X","muscle_group":"g"},"sets":[]}]') as wt \gset
select pg_temp.ok('treino guarda as tags', (select tags = array['Viagem', 'Em jejum'] from public.workout_sessions where id = :wt));
delete from public.workout_sessions where id = :wt;
insert into public.health_items (profile_id, kind, title) values (:pa, 'allergy', 'Teste');
insert into public.health_events (profile_id, event_date, category, title) values (:pa, '2026-01-10', 'lab', 'Exame de teste');
insert into storage.objects (bucket_id, name) values ('saude', '00000000-0000-0000-0000-00000000000a/1/exame.pdf');
select pg_temp.ok('A vê o próprio documento', (select count(*) = 1 from storage.objects));
select pg_temp.fails('resultado repetido no mesmo dia', format('insert into public.lab_results (profile_id, collected_on, marker, value) values (%s, ''2026-01-10'', ''glicose'', 91)', :pa));
select pg_temp.fails('treino sem exercícios', format('select public.create_workout(''{"profile_id":%s,"title":"t","location":"home"}'', ''[]'')', :pa));

-- Tratamento: estoque ligado às aplicações, lembrete e aparelhos.
insert into public.medication_stock (profile_id, medication, dose_mg, quantity) values (:pa, 'Teste', 5, 4) returning id as sa \gset
insert into public.treatment_plans (profile_id, medication, reminder_on) values (:pa, 'Teste', true);
-- Aplicação em 10/01/2026, às 20:00 em Brasília (já é dia 10, 23:00, em UTC). A próxima é no dia 17.
insert into public.dose_logs (profile_id, stock_id, taken_at, medication, dose_mg, site) values (:pa, :sa, extract(epoch from timestamptz '2026-01-10T20:00:00-03:00') * 1000, 'Teste', 5, 'abdomen_left');
insert into public.symptom_logs (profile_id, recorded_at, symptom, intensity) values (:pa, 1, 'nausea', 2);
insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://web.push.apple.com/abc', 'k', 'a');
select pg_temp.fails('aparelho com endereço de outro site', 'insert into public.push_subscriptions (endpoint, p256dh, auth) values (''https://exemplo.com/push.apple.com/'', ''k'', ''a'')');
select pg_temp.fails('aparelho com endereço parecido', 'insert into public.push_subscriptions (endpoint, p256dh, auth) values (''https://xpush.apple.com.exemplo.com/a'', ''k'', ''a'')');
select pg_temp.fails('sintoma com intensidade inválida', format('insert into public.symptom_logs (profile_id, recorded_at, symptom, intensity) values (%s, 2, ''nausea'', 4)', :pa));
select pg_temp.fails('usuário não lista lembretes', 'select * from public.due_dose_reminders()');
reset role; set role service_role;
create function pg_temp.due(p_at text) returns bigint language sql as $$ select count(*) from public.due_dose_reminders(p_at::timestamptz) $$;
select pg_temp.ok('sem lembrete antes do dia', pg_temp.due('2026-01-16T23:30:00-03:00') = 0);
select pg_temp.ok('sem lembrete antes da hora', pg_temp.due('2026-01-17T08:59:00-03:00') = 0);
select pg_temp.ok('lembrete no dia e na hora', (select body = 'hoje é dia da aplicação.' and local_day = '2026-01-17' from public.due_dose_reminders('2026-01-17T09:00:00-03:00')));
select pg_temp.ok('lembrete de atraso', (select body like 'a aplicação está atrasada%' from public.due_dose_reminders('2026-01-21T09:00:00-03:00')));
select pg_temp.ok('para de avisar depois de 4 dias', pg_temp.due('2026-01-22T09:00:00-03:00') = 0);
update public.treatment_plans set last_reminded_on = '2026-01-17';
select pg_temp.ok('um aviso por dia', pg_temp.due('2026-01-17T10:00:00-03:00') = 0 and pg_temp.due('2026-01-18T10:00:00-03:00') = 1);
reset role; set role authenticated;

-- Cópia diária do Apple Saúde: só a rotina executa, e repetir não duplica.
select pg_temp.fails('usuário não executa a cópia', format('select public.sync_apple_health(%s, ''[]'', ''[]'')', :pa));
select pg_temp.fails('usuário não executa a cópia de treinos', format('select public.sync_apple_workouts(%s, ''[]'')', :pa));
reset role;
\set dias '[{"date":"2026-01-10","steps":100.6,"distance_m":1500,"hrv_ms":25.5,"weight_kg":80.04,"body_fat_fraction":0.25,"lean_mass_kg":60.03},{"date":"2026-01-11","steps":50}]'
\set sono '[{"date":"2026-01-10","start_at":"2026-01-10T01:00:00-03:00","end_at":"2026-01-10T04:00:00-03:00","stages":{"core":7200,"awake":600},"vitals":{"heart_rate_bpm":{"min":60,"avg":65.4}}},{"date":"2026-01-10","start_at":"2026-01-10T14:00:00-03:00","end_at":"2026-01-10T15:00:00-03:00","stages":{"asleep":3600}}]'
select public.sync_apple_health(:pa, :'dias', :'sono') as s1 \gset
select public.sync_apple_health(:pa, :'dias', jsonb_set(:'sono', '{0,start_at}', '"2026-01-10T00:50:00-03:00"')) as s2 \gset
select pg_temp.ok('cópia repetida dá o mesmo resultado', :'s1'::jsonb = '{"days":2,"sleep":2,"body":1}' and :'s1'::jsonb = :'s2'::jsonb);
select public.sync_apple_health(:pa, '[{"date":"2026-01-10","steps":120}]', '[]');
set role authenticated;
select pg_temp.ok('cópia converte e não duplica', (select count(*) = 2 from public.activity_logs)
  and (select steps = 120 and distance_km = 1.5 and hrv_ms = 25.5 and sleep_hours = 3 and to_timestamp(recorded_at / 1000) = '2026-01-10T12:00:00-03:00' from public.activity_logs order by recorded_at limit 1)
  and (select count(*) = 2 from public.sleep_sessions)
  and (select weight_kg = 80.04 and body_fat_pct = 25 and fat_mass_kg = 20 and lean_mass_kg = 60 from public.body_measurements where source = 'apple_health'));
reset role;
\set treinos '[{"start_at":"2026-01-10T19:00:00-03:00","activity":"walking","duration_s":1800.4,"energy_kcal":100.5,"distance_m":2000,"avg_hr":99.6,"max_hr":120,"title":null,"source":"App"}]'
select public.sync_apple_workouts(:pa, :'treinos');
update public.recorded_workouts set tags = array['Viagem'];
select public.sync_apple_workouts(:pa, :'treinos');
select pg_temp.ok('a cópia diária não apaga as tags', (select tags = array['Viagem'] from public.recorded_workouts));
select pg_temp.ok('treino copiado uma vez, já convertido', (select count(*) = 1 and bool_and(duration_seconds = 1800 and distance_km = 2 and average_heart_rate = 100) from public.recorded_workouts));
insert into public.body_measurements (user_id, profile_id, recorded_at, weight_kg) values ('00000000-0000-0000-0000-00000000000a', :pa, extract(epoch from timestamptz '2026-01-12T22:30:00-03:00') * 1000, 79);
select pg_temp.ok('peso digitado no mesmo dia tem prioridade', public.sync_apple_health(:pa, '[{"date":"2026-01-12","weight_kg":78}]', '[]') ->> 'body' = '0');
delete from public.body_measurements where recorded_at > 1000;
set role authenticated;

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b"}';
insert into public.profiles (name) values ('Pessoa B');
select id as pb from public.profiles \gset
select pg_temp.ok('B vê só o próprio perfil', (select array_agg(name) = array['Pessoa B'] from public.profiles));
select pg_temp.ok('B não vê dados de A', not exists (select 1 from public.body_measurements) and not exists (select 1 from public.sleep_sessions) and not exists (select 1 from public.recorded_workouts) and not exists (select 1 from public.workout_sessions) and not exists (select 1 from public.workout_exercises) and not exists (select 1 from public.exercise_sets) and not exists (select 1 from public.fasting_sessions) and not exists (select 1 from public.exercise_substitutions));
select pg_temp.ok('B não vê a saúde nem os documentos de A', not exists (select 1 from public.lab_results) and not exists (select 1 from public.health_items) and not exists (select 1 from public.health_events) and not exists (select 1 from storage.objects));
select pg_temp.ok('B não vê o tratamento de A', not exists (select 1 from public.treatment_plans) and not exists (select 1 from public.dose_logs) and not exists (select 1 from public.medication_stock) and not exists (select 1 from public.symptom_logs) and not exists (select 1 from public.push_subscriptions));
select pg_temp.fails('B não grava aplicação no perfil de A', format('insert into public.dose_logs (profile_id, taken_at, medication, dose_mg) values (%s, 9, ''x'', 1)', :pa));
select pg_temp.fails('B não usa o estoque de A', format('insert into public.dose_logs (profile_id, stock_id, taken_at, medication, dose_mg) values (%s, %s, 9, ''x'', 1)', :pb, :sa));
select pg_temp.fails('B não grava exame no perfil de A', format('insert into public.lab_results (profile_id, collected_on, marker, value) values (%s, ''2026-01-11'', ''glicose'', 1)', :pa));
select pg_temp.fails('B não importa saúde no perfil de A', format('select public.import_health(%s, ''{"items":[{"kind":"allergy","title":"x"}]}'')', :pa));
select pg_temp.fails('B não envia arquivo para a pasta de A', 'insert into storage.objects (bucket_id, name) values (''saude'', ''00000000-0000-0000-0000-00000000000a/1/x.pdf'')');
select pg_temp.fails('arquivo fora de pasta', 'insert into storage.objects (bucket_id, name) values (''saude'', ''x.pdf'')');
with d as (delete from storage.objects returning 1) select pg_temp.ok('B não apaga documento de A', (select count(*) = 0 from d));
with u as (update public.profiles set name = 'invadido' where id = :pa returning 1) select pg_temp.ok('B não altera A', (select count(*) = 0 from u));
with d as (delete from public.profiles where id = :pa returning 1) select pg_temp.ok('B não apaga A', (select count(*) = 0 from d));
select pg_temp.fails('B não grava no perfil de A', format('insert into public.body_measurements (profile_id, recorded_at) values (%s, 5)', :pa));
select pg_temp.fails('B não grava em nome de A', format('insert into public.body_measurements (profile_id, user_id, recorded_at) values (%s, ''00000000-0000-0000-0000-00000000000a'', 5)', :pa));
select pg_temp.fails('B não transfere registro para A', format('update public.profiles set user_id = ''00000000-0000-0000-0000-00000000000a'' where id = %s', :pb));
select pg_temp.fails('B não cria treino no perfil de A', format('select public.create_workout(''{"profile_id":%s,"title":"t","location":"home"}'', ''[{"exercise":{"exercise_key":"x","name":"X","muscle_group":"g"},"sets":[]}]'')', :pa));
select pg_temp.fails('B não troca exercício de A', format('select public.replace_exercise(%s, %s, ''pain'', null, ''{"exercise_key":"y","name":"Y","muscle_group":"g"}'', ''[]'')', :wa, :er));

-- Importação: v1 (site antigo) duas vezes, depois v2 com filhos.
\set v1 '{"version":1,"profiles":[{"profile":{"id":7,"household_key":"k","name":"Pessoa B","birth_date":""},"measurements":[{"id":1,"profile_id":7,"recorded_at":10,"weight_kg":70}],"activity":[{"id":1,"recorded_at":10,"source":"strava","steps":5}],"goals":[{"effective_date":"2026-01-01","move_calories":300,"exercise_minutes":30,"stand_hours":10,"steps":1,"water_ml":1,"sleep_hours":7,"weekly_workout_days":3,"weekly_aerobic_minutes":1}],"workouts":[{"id":9,"title":"Antigo","location":"home","status":"active","created_at":"2026-01-01T00:00:00.000Z"}],"fasts":[{"protocol":"14_10","planned_hours":14,"started_at":1,"planned_end_at":2,"status":"active"}],"achievements":[]}]}'
select public.import_backup(:'v1') as r1 \gset
select pg_temp.ok('importa v1 no perfil de mesmo nome', :'r1'::jsonb = '{"profiles":0,"measurements":1,"activity":1,"goals":1,"workouts":1,"fasts":1,"achievements":0,"health":0}');
select public.import_backup(:'v1') as r2 \gset
select pg_temp.ok('importar de novo não duplica', :'r2'::jsonb = '{"profiles":0,"measurements":0,"activity":0,"goals":0,"workouts":0,"fasts":0,"achievements":0,"health":0}');
select pg_temp.ok('treino importado não fica preso em andamento', (select status = 'cancelled' from public.workout_sessions));
select public.import_backup(jsonb_set(:'v1', '{profiles,0,workouts,0,exercises}', '[{"id":1,"exercise_key":"a","name":"A","muscle_group":"g","sets":[{"set_number":1}]}]')) as r2b \gset
select pg_temp.ok('arquivo completo preenche treino que veio sem exercícios', (select count(*) = 1 from public.workout_sessions) and (select count(*) = 1 from public.exercise_sets));
\set v2 '{"version":2,"profiles":[{"profile":{"name":"Outra"},"workouts":[{"title":"Novo","location":"home","status":"completed","created_at":"2026-02-01T00:00:00Z","exercises":[{"id":50,"exercise_key":"a","name":"A","muscle_group":"g","position":0,"status":"skipped","sets":[{"set_number":1,"weight_kg":10,"completed":true}]},{"id":51,"exercise_key":"b","name":"B","muscle_group":"g","position":0,"status":"completed","sets":[]}],"symptoms":[{"exercise_id":51,"recorded_at":3,"symptom":"nausea","intensity":2,"action_taken":"monitored"}],"substitutions":[{"original_workout_exercise_id":50,"replacement_workout_exercise_id":51,"reason":"pain","replaced_at":3}]}],"templates":[{"name":"T","focus":"f","location":"home","exercise_plan":[]}],"meal_plan":{"title":"P","plan":{"receitas":[]}}}]}'
select public.import_backup(:'v2') as r3 \gset
select pg_temp.ok('importa v2 com séries, sintomas, trocas, modelos e marmitas',
  (select count(*) = 1 from public.exercise_sets where weight_kg = 10)
  and (select count(*) = 1 from public.workout_symptoms y join public.workout_exercises e on e.id = y.exercise_id and e.name = 'B')
  and (select count(*) = 1 from public.exercise_substitutions) and (select count(*) = 1 from public.workout_templates) and (select count(*) = 1 from public.meal_plans));
\set v3 '{"version":2,"profiles":[{"profile":{"name":"Outra"},"measurements":[{"recorded_at":5,"weight_kg":70,"lean_mass_kg":50}],"activity":[{"recorded_at":5,"source":"apple_health","steps":1,"hrv_ms":30}],"sleep":[{"source":"apple_health","sleep_date":"2026-01-01","started_at":1,"ended_at":2,"deep_minutes":1,"core_minutes":0,"rem_minutes":0,"unspecified_minutes":0,"awake_minutes":0}],"recorded_workouts":[{"source_app":"App","activity":"walking","started_at":7,"duration_seconds":60}]}]}'
select public.import_backup(:'v3');
select pg_temp.ok('importa sono e VFC uma vez só', public.import_backup_sleep(:'v3') = 1 and public.import_backup_sleep(:'v3') = 0);
select pg_temp.ok('importa treinos gravados uma vez só', public.import_backup_recorded(:'v3') = 1 and public.import_backup_recorded(:'v3') = 0);
select pg_temp.ok('importa a massa magra', (select count(*) = 1 from public.body_measurements where lean_mass_kg = 50));
select pg_temp.ok('importa a VFC', (select hrv_ms = 30 from public.activity_logs where source = 'apple_health'));
\set v4 '{"version":3,"profiles":[{"profile":{"name":"Outra"},"health":{"items":[{"kind":"condition","title":"Exemplo"}],"events":[{"event_date":"2026-01-01","category":"lab","title":"Exame","documents":["a.pdf"]}],"results":[{"collected_on":"2026-01-01","marker":"glicose","value":90.5}]}}]}'
select pg_temp.ok('importa saúde', (public.import_backup(:'v4') ->> 'health')::int = 3);
select pg_temp.ok('importar saúde de novo não duplica', (public.import_backup(:'v4') ->> 'health')::int = 0);
\set v5 '{"version":3,"profiles":[{"profile":{"name":"Outra"},"workouts":[{"title":"Novo","location":"home","status":"completed","created_at":"2026-02-01T00:00:00Z","tags":["Cansado"]}],"recorded_workouts":[{"source_app":"App","activity":"walking","started_at":7,"duration_seconds":60,"tags":["Viagem"]}],"health":{"events":[{"event_date":"2026-01-01","category":"lab","title":"Exame","tags":["Check-up 2026","Ombro"]}]}}]}'
select public.import_backup(:'v5'); select public.import_backup_recorded(:'v5');
select pg_temp.ok('importa tags uma vez só', public.import_backup_tags(:'v5') = 3 and public.import_backup_tags(:'v5') = 0);
select pg_temp.ok('tags importadas nos registros certos', (select tags = array['Check-up 2026', 'Ombro'] from public.health_events) and (select tags = array['Cansado'] from public.workout_sessions where title = 'Novo') and (select tags = array['Viagem'] from public.recorded_workouts));
select pg_temp.ok('backup antigo, sem tags, é aceito', public.import_backup_tags(:'v4') = 0);
\set v6 '{"version":3,"profiles":[{"profile":{"name":"Outra"},"treatment":{"plan":{"medication":"Teste","interval_days":7,"reminder_on":true,"reminder_time":"08:00:00","time_zone":"America/Sao_Paulo"},"stock":[{"id":90,"medication":"Teste","dose_mg":5,"quantity":4,"created_at":"2026-01-01T00:00:00Z"}],"doses":[{"stock_id":90,"taken_at":5,"medication":"Teste","dose_mg":5,"site":"thigh_left"},{"stock_id":null,"taken_at":6,"medication":"Teste","dose_mg":2.5}],"symptoms":[{"recorded_at":5,"symptom":"nausea","intensity":1}]}}]}'
select pg_temp.ok('importa o tratamento uma vez só', public.import_backup_treatment(:'v6') = 5 and public.import_backup_treatment(:'v6') = 0);
select pg_temp.ok('aplicação importada continua ligada ao estoque, e o lembrete volta desligado', (select count(*) = 1 from public.dose_logs d join public.medication_stock m on m.id = d.stock_id where d.taken_at = 5) and (select not reminder_on from public.treatment_plans));
select pg_temp.ok('backup antigo, sem tratamento, é aceito', public.import_backup_treatment(:'v4') = 0);
delete from public.medication_stock;
select pg_temp.ok('apagar o estoque não apaga as aplicações', (select count(*) = 2 and bool_and(stock_id is null) from public.dose_logs));
select pg_temp.fails('tags demais', 'update public.health_events set tags = array_fill(''x''::text, array[21])');
select pg_temp.fails('arquivo inválido', 'select public.import_backup(''{}'')');
delete from public.profiles;
select pg_temp.ok('excluir perfis apaga o histórico', not exists (select 1 from public.workout_sessions) and not exists (select 1 from public.exercise_sets) and not exists (select 1 from public.lab_results) and not exists (select 1 from public.health_events) and not exists (select 1 from public.health_items) and not exists (select 1 from public.dose_logs) and not exists (select 1 from public.symptom_logs));

set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a"}';
select pg_temp.ok('dados de A continuam intactos', (select count(*) = 1 from public.body_measurements) and (select count(*) = 2 from public.workout_exercises) and (select count(*) = 1 from public.lab_results));
-- Duas etapas: ligadas, só a sessão que passou pelo código enxerga ou grava.
select id as pa from public.profiles \gset
insert into public.health_files (id, profile_id, name) values ('00000000-0000-0000-0000-0000000000f1', :pa, 'exame.pdf');
select pg_temp.fails('nome de documento repetido', format('insert into public.health_files (id, profile_id, name) values (gen_random_uuid(), %s, ''exame.pdf'')', :pa));
select pg_temp.fails('usuário não lê os fatores', 'select * from auth.mfa_factors');
reset role;
select pg_temp.ok('toda tabela exige as duas etapas', not exists (select 1 from pg_class c where relnamespace='public'::regnamespace and relkind='r' and not exists (select 1 from pg_policy p where p.polrelid = c.oid and not p.polpermissive and p.polcmd = '*' and pg_get_expr(p.polqual, c.oid) like '%mfa_ok%' and pg_get_expr(p.polwithcheck, c.oid) like '%mfa_ok%')));
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-00000000000a', 'unverified');
set role authenticated;
select pg_temp.ok('cadastro pela metade não bloqueia', exists (select 1 from public.profiles));
reset role; update auth.mfa_factors set status = 'verified'; set role authenticated;
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal1"}';
select pg_temp.ok('só com a senha não vê nada', not public.mfa_ok() and not exists (select 1 from public.profiles) and not exists (select 1 from public.lab_results) and not exists (select 1 from public.health_files) and not exists (select 1 from storage.objects));
select pg_temp.fails('só com a senha não grava', 'insert into public.profiles (name) values (''x'')');
select pg_temp.fails('só com a senha não envia documento', 'insert into storage.objects (bucket_id, name) values (''saude'', ''00000000-0000-0000-0000-00000000000a/1/y'')');
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","aal":"aal1"}';
select pg_temp.ok('duas etapas de A não afetam B', public.mfa_ok());
set request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","aal":"aal2"}';
select pg_temp.ok('com o código vê tudo de novo', (select count(*) = 1 from public.body_measurements) and (select count(*) = 1 from public.health_files) and (select count(*) = 1 from storage.objects));
reset role;
set role anon; set request.jwt.claims = '{}';
select pg_temp.fails('visitante sem login não lê nada', 'select * from public.profiles');
select pg_temp.fails('visitante sem login não lê exames', 'select * from public.lab_results');
select pg_temp.ok('visitante sem login não vê documentos', not exists (select 1 from storage.objects));
