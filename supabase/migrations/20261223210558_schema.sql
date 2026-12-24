-- fyt: tabelas, regras de acesso e funções.
-- Regra única de acesso: cada linha pertence a um usuário (user_id) e só ele a lê ou altera.
-- As chaves estrangeiras compostas (id, user_id) impedem ligar um registro ao de outra pessoa.
-- Datas de eventos ficam em milissegundos (bigint), no mesmo formato do aplicativo.

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create table public.profiles (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  is_default boolean not null default false,
  birth_date date,
  sex text not null default 'not_informed' check (sex in ('male','female','other','not_informed')),
  height_cm double precision check (height_cm between 30 and 260),
  initial_weight_kg double precision check (initial_weight_kg between 1 and 500),
  experience text not null default 'beginner' check (experience in ('beginner','intermediate','advanced')),
  shoulder_pain_left smallint not null default 0 check (shoulder_pain_left between 0 and 10),
  shoulder_pain_right smallint not null default 0 check (shoulder_pain_right between 0 and 10),
  has_diabetes boolean not null default false,
  has_hypertension boolean not null default false,
  has_shoulder_bursitis boolean not null default false,
  medical_clearance boolean not null default false,
  fasting_professional_clearance boolean not null default false,
  medications text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name),
  unique (id, user_id)
);

create table public.body_measurements (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  recorded_at bigint not null check (recorded_at > 0),
  weight_kg double precision,
  bmi double precision,
  body_fat_pct double precision,
  fat_mass_kg double precision,
  skeletal_muscle_pct double precision,
  skeletal_muscle_kg double precision,
  muscle_mass_pct double precision,
  muscle_mass_kg double precision,
  visceral_fat double precision,
  water_pct double precision,
  water_kg double precision,
  metabolism_kcal double precision,
  obesity_pct double precision,
  neck_cm double precision,
  shoulder_cm double precision,
  chest_cm double precision,
  waist_cm double precision,
  left_arm_cm double precision,
  right_arm_cm double precision,
  left_forearm_cm double precision,
  right_forearm_cm double precision,
  upper_abdomen_cm double precision,
  lower_abdomen_cm double precision,
  left_thigh_cm double precision,
  right_thigh_cm double precision,
  left_calf_cm double precision,
  right_calf_cm double precision,
  hip_cm double precision,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  recorded_at bigint not null check (recorded_at > 0),
  source text not null default 'manual' check (source in ('manual','apple_health','apple_watch','strava','scale')),
  steps integer check (steps >= 0),
  active_calories double precision check (active_calories >= 0),
  exercise_minutes integer check (exercise_minutes >= 0),
  stand_hours integer check (stand_hours between 0 and 24),
  distance_km double precision check (distance_km >= 0),
  resting_heart_rate integer check (resting_heart_rate > 0),
  average_heart_rate integer check (average_heart_rate > 0),
  max_heart_rate integer check (max_heart_rate > 0),
  sleep_hours double precision check (sleep_hours between 0 and 24),
  blood_glucose_mg_dl double precision check (blood_glucose_mg_dl > 0),
  systolic_bp integer check (systolic_bp > 0),
  diastolic_bp integer check (diastolic_bp > 0),
  vo2_max double precision check (vo2_max > 0),
  notes text,
  created_at timestamptz not null default now(),
  unique (profile_id, source, recorded_at),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.daily_goals (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  effective_date date not null,
  move_calories integer not null default 350 check (move_calories >= 0),
  exercise_minutes integer not null default 30 check (exercise_minutes >= 0),
  stand_hours integer not null default 10 check (stand_hours between 0 and 24),
  steps integer not null default 6000 check (steps >= 0),
  water_ml integer not null default 2500 check (water_ml >= 0),
  sleep_hours double precision not null default 7 check (sleep_hours between 0 and 24),
  weekly_workout_days integer not null default 3 check (weekly_workout_days between 0 and 7),
  weekly_aerobic_minutes integer not null default 120 check (weekly_aerobic_minutes >= 0),
  target_weight_kg double precision,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, effective_date),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.workout_templates (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  name text not null,
  focus text not null,
  location text not null check (location in ('full_gym','limited_gym','home','pool','outdoor')),
  target_duration_minutes integer,
  exercise_plan jsonb not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.workout_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  title text not null,
  location text not null check (location in ('full_gym','limited_gym','home','pool','outdoor')),
  equipment_notes text,
  planned_duration_minutes integer,
  started_at bigint,
  finished_at bigint,
  status text not null default 'planned' check (status in ('planned','active','completed','cancelled')),
  focus text,
  pre_glucose_mg_dl double precision,
  post_glucose_mg_dl double precision,
  pre_systolic_bp integer,
  pre_diastolic_bp integer,
  shoulder_pain_left_before smallint check (shoulder_pain_left_before between 0 and 10),
  shoulder_pain_right_before smallint check (shoulder_pain_right_before between 0 and 10),
  active_calories double precision,
  average_heart_rate integer,
  max_heart_rate integer,
  xp_earned integer not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.workout_exercises (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id bigint not null,
  exercise_key text not null,
  name text not null,
  muscle_group text not null,
  equipment text,
  video_url text check (video_url is null or video_url like 'https://%'),
  "position" integer not null,
  planned_sets integer not null default 1,
  planned_reps text,
  planned_rest_seconds integer not null default 60 check (planned_rest_seconds >= 0),
  metric_type text not null default 'weight_reps' check (metric_type in ('weight_reps','bodyweight_reps','duration','distance','mobility')),
  status text not null default 'pending' check (status in ('pending','ready','active','completed','skipped')),
  skip_reason text check (skip_reason in ('equipment','fatigue','pain','shoulder_discomfort','medical_guidance','other')),
  skip_notes text,
  pain_before smallint check (pain_before between 0 and 10),
  pain_after smallint check (pain_after between 0 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade
);

create table public.exercise_sets (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_exercise_id bigint not null,
  set_number integer not null,
  planned_reps integer,
  completed_reps integer,
  weight_kg double precision,
  duration_seconds integer,
  distance_meters double precision,
  incline_pct double precision,
  speed_kmh double precision,
  rpe smallint check (rpe between 1 and 10),
  completed boolean not null default false,
  completed_at bigint,
  notes text,
  unique (id, user_id),
  foreign key (workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade
);

create table public.workout_symptoms (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id bigint not null,
  exercise_id bigint,
  recorded_at bigint not null,
  symptom text not null check (symptom in ('shoulder_pain','joint_pain','dizziness','nausea','unusual_shortness_of_breath','chest_discomfort','palpitations','weakness','hypoglycemia_signs','other')),
  intensity smallint not null check (intensity between 0 and 10),
  action_taken text not null check (action_taken in ('monitored','reduced_load','reduced_range','substituted','rested','ended_exercise','ended_workout','sought_help')),
  notes text,
  unique (id, user_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade,
  foreign key (exercise_id, user_id) references public.workout_exercises (id, user_id) on delete set null (exercise_id)
);

create table public.exercise_substitutions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id bigint not null,
  original_workout_exercise_id bigint not null,
  replacement_workout_exercise_id bigint not null,
  reason text not null check (reason in ('equipment','fatigue','pain','shoulder_discomfort','medical_guidance','preference','other')),
  notes text,
  replaced_at bigint not null,
  unique (id, user_id),
  foreign key (session_id, user_id) references public.workout_sessions (id, user_id) on delete cascade,
  foreign key (original_workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade,
  foreign key (replacement_workout_exercise_id, user_id) references public.workout_exercises (id, user_id) on delete cascade
);

create table public.fasting_sessions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  protocol text not null check (protocol in ('14_10','16_8','18_6','20_4','custom')),
  goal text not null default 'adaptation' check (goal in ('adaptation','weight_loss','glycemic_routine','discipline','custom')),
  planned_hours double precision not null check (planned_hours between 8 and 36),
  started_at bigint not null,
  planned_end_at bigint not null,
  ended_at bigint,
  status text not null default 'active' check (status in ('active','completed','ended_early','cancelled')),
  pre_glucose_mg_dl double precision,
  end_glucose_mg_dl double precision,
  water_ml integer not null default 0 check (water_ml >= 0),
  symptoms text,
  end_reason text,
  trained_during_fast boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.achievements (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  code text not null,
  title text not null,
  description text,
  unlocked_at bigint not null,
  xp integer not null default 0,
  unique (profile_id, code),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

create table public.meal_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  profile_id bigint not null,
  title text not null default 'Plano de marmitas',
  plan jsonb not null check (jsonb_typeof(plan) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id),
  unique (id, user_id),
  foreign key (profile_id, user_id) references public.profiles (id, user_id) on delete cascade
);

-- Um jejum ativo por perfil, garantido pelo banco.
create unique index fasting_one_active_uq on public.fasting_sessions (profile_id) where status = 'active';

create index body_measurements_recent_idx on public.body_measurements (profile_id, recorded_at desc);
create index activity_logs_recent_idx on public.activity_logs (profile_id, recorded_at desc);
create index workout_templates_profile_idx on public.workout_templates (profile_id);
create index workout_sessions_recent_idx on public.workout_sessions (profile_id, created_at desc);
create index workout_exercises_session_idx on public.workout_exercises (session_id, "position");
create index exercise_sets_exercise_idx on public.exercise_sets (workout_exercise_id, set_number);
create index workout_symptoms_session_idx on public.workout_symptoms (session_id);
create index workout_symptoms_exercise_idx on public.workout_symptoms (exercise_id);
create index exercise_substitutions_session_idx on public.exercise_substitutions (session_id);
create index exercise_substitutions_original_idx on public.exercise_substitutions (original_workout_exercise_id);
create index exercise_substitutions_replacement_idx on public.exercise_substitutions (replacement_workout_exercise_id);
create index fasting_sessions_recent_idx on public.fasting_sessions (profile_id, started_at desc);

-- Índices por dono, usados pelas regras de acesso.
create index body_measurements_user_idx on public.body_measurements (user_id);
create index activity_logs_user_idx on public.activity_logs (user_id);
create index daily_goals_user_idx on public.daily_goals (user_id);
create index workout_templates_user_idx on public.workout_templates (user_id);
create index workout_sessions_user_idx on public.workout_sessions (user_id);
create index workout_exercises_user_idx on public.workout_exercises (user_id);
create index exercise_sets_user_idx on public.exercise_sets (user_id);
create index workout_symptoms_user_idx on public.workout_symptoms (user_id);
create index exercise_substitutions_user_idx on public.exercise_substitutions (user_id);
create index fasting_sessions_user_idx on public.fasting_sessions (user_id);
create index achievements_user_idx on public.achievements (user_id);
create index meal_plans_user_idx on public.meal_plans (user_id);

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger daily_goals_touch before update on public.daily_goals for each row execute function public.touch_updated_at();
create trigger workout_templates_touch before update on public.workout_templates for each row execute function public.touch_updated_at();
create trigger workout_sessions_touch before update on public.workout_sessions for each row execute function public.touch_updated_at();
create trigger workout_exercises_touch before update on public.workout_exercises for each row execute function public.touch_updated_at();
create trigger meal_plans_touch before update on public.meal_plans for each row execute function public.touch_updated_at();

-- Regras de acesso
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
create policy "profiles: somente o dono" on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.body_measurements enable row level security;
revoke all on public.body_measurements from anon, authenticated;
grant select, insert, update, delete on public.body_measurements to authenticated;
create policy "body_measurements: somente o dono" on public.body_measurements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.activity_logs enable row level security;
revoke all on public.activity_logs from anon, authenticated;
grant select, insert, update, delete on public.activity_logs to authenticated;
create policy "activity_logs: somente o dono" on public.activity_logs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.daily_goals enable row level security;
revoke all on public.daily_goals from anon, authenticated;
grant select, insert, update, delete on public.daily_goals to authenticated;
create policy "daily_goals: somente o dono" on public.daily_goals for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.workout_templates enable row level security;
revoke all on public.workout_templates from anon, authenticated;
grant select, insert, update, delete on public.workout_templates to authenticated;
create policy "workout_templates: somente o dono" on public.workout_templates for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.workout_sessions enable row level security;
revoke all on public.workout_sessions from anon, authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
create policy "workout_sessions: somente o dono" on public.workout_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.workout_exercises enable row level security;
revoke all on public.workout_exercises from anon, authenticated;
grant select, insert, update, delete on public.workout_exercises to authenticated;
create policy "workout_exercises: somente o dono" on public.workout_exercises for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.exercise_sets enable row level security;
revoke all on public.exercise_sets from anon, authenticated;
grant select, insert, update, delete on public.exercise_sets to authenticated;
create policy "exercise_sets: somente o dono" on public.exercise_sets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.workout_symptoms enable row level security;
revoke all on public.workout_symptoms from anon, authenticated;
grant select, insert, update, delete on public.workout_symptoms to authenticated;
create policy "workout_symptoms: somente o dono" on public.workout_symptoms for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.exercise_substitutions enable row level security;
revoke all on public.exercise_substitutions from anon, authenticated;
grant select, insert, update, delete on public.exercise_substitutions to authenticated;
create policy "exercise_substitutions: somente o dono" on public.exercise_substitutions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.fasting_sessions enable row level security;
revoke all on public.fasting_sessions from anon, authenticated;
grant select, insert, update, delete on public.fasting_sessions to authenticated;
create policy "fasting_sessions: somente o dono" on public.fasting_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.achievements enable row level security;
revoke all on public.achievements from anon, authenticated;
grant select, insert, update, delete on public.achievements to authenticated;
create policy "achievements: somente o dono" on public.achievements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

alter table public.meal_plans enable row level security;
revoke all on public.meal_plans from anon, authenticated;
grant select, insert, update, delete on public.meal_plans to authenticated;
create policy "meal_plans: somente o dono" on public.meal_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
