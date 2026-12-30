import { useMutation, useQuery, useQueryClient, type UseMutationOptions } from "@tanstack/react-query";
import { fromDb, toDb } from "@shared/case";
import { fileKey } from "@shared/health";
import type { MealPlan } from "@shared/mealPlan";
import { supabase } from "./supabase";
import type * as D from "./types";

type Result = { data: unknown; error: { message: string; code?: string } | null };

const messages: Record<string, string> = {
  "23505": "Já existe um registro igual a este.",
  "23514": "Há um valor fora do intervalo permitido. Confira os campos.",
  "42501": "Você não tem acesso a este registro.",
};

async function run<T>(request: PromiseLike<Result>): Promise<T> {
  const { data, error } = await request;
  if (error) {
    if (/fetch/i.test(error.message)) throw new Error("Sem conexão com o servidor. Verifique a internet e tente de novo.");
    throw new Error(messages[error.code ?? ""] ?? error.message);
  }
  return fromDb<T>(data);
}

/** O servidor devolve no máximo 1.000 linhas por vez; o backup precisa de todas. */
async function all<T>(page: (from: number, to: number) => PromiseLike<Result>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const part = await run<T[]>(page(from, from + 999));
    rows.push(...part);
    if (part.length < 1000) return rows;
  }
}

type Enabled = { enabled?: boolean; refetchInterval?: number };

function query<I, O>(name: string, fn: (input: I) => Promise<O>) {
  return { useQuery: (input: I, options: Enabled = {}) => useQuery({ queryKey: [name, input], queryFn: () => fn(input), ...options }) };
}

/** Depois de gravar, as consultas listadas em `touches` são atualizadas antes de avisar a tela. */
function mutation<I, O>(fn: (input: I) => Promise<O>, touches: string[]) {
  return {
    useMutation: (options: Pick<UseMutationOptions<O, Error, I>, "onSuccess" | "onError"> = {}) => {
      const client = useQueryClient();
      return useMutation<O, Error, I>({
        ...options,
        mutationFn: async input => {
          const output = await fn(input);
          await Promise.all(touches.map(name => client.invalidateQueries({ queryKey: [name] })));
          return output;
        },
      });
    },
  };
}

const WORKOUT = "*, exercises:workout_exercises!workout_exercises_session_id_user_id_fkey(*, sets:exercise_sets(*))";

type NestedWorkout = D.WorkoutSession & { exercises: D.WorkoutExercise[] };
function detail({ exercises, ...session }: NestedWorkout): D.WorkoutDetail {
  return {
    session,
    exercises: [...exercises].sort((a, b) => a.position - b.position || a.id - b.id).map(item => ({ ...item, sets: [...item.sets].sort((a, b) => a.setNumber - b.setNumber) })),
  };
}

type ByProfile = { profileId: number; limit?: number };
const recent = <T>(table: string, column: string, fallback: number) => ({ profileId, limit = fallback }: ByProfile) =>
  run<T[]>(supabase.from(table).select("*").eq("profile_id", profileId).order(column, { ascending: false }).order("id", { ascending: false }).limit(limit));

const listWorkouts = recent<D.WorkoutSession>("workout_sessions", "created_at", 30);
const listActivity = recent<D.ActivityLog>("activity_logs", "recorded_at", 30);

/** Lista completa de uma tabela do perfil, da mais recente para a mais antiga. */
const health = <T>(table: string, column: string) => ({ profileId }: ByProfile) =>
  all<T>((start, end) => supabase.from(table).select("*").eq("profile_id", profileId).order(column, { ascending: false }).order("id").range(start, end));
/** Incluir, alterar e excluir seguem o mesmo caminho nas tabelas de saúde e de tratamento. */
const healthWrites = <I extends object>(table: string, name: string, alsoOnRemove: string[] = []) => ({
  save: mutation(async ({ profileId, id, values }: { profileId: number; id: number | null; values: Partial<I> }) => {
    await run(id ? supabase.from(table).update(toDb(values)).eq("id", id) : supabase.from(table).insert(toDb({ profileId, ...values })));
  }, [name]),
  remove: mutation(async ({ id }: { id: number }) => { await run(supabase.from(table).delete().eq("id", id)); }, [name, ...alsoOnRemove]),
});

/**
 * Documentos ficam na pasta <usuário>/<perfil> de uma área privada; as regras do banco só abrem a pasta do dono.
 * O arquivo é guardado com um código no lugar do nome, para o endereço temporário não revelar de que exame se trata.
 * O nome fica na tabela health_files.
 */
const files = () => supabase.storage.from("saude");
async function folder(profileId?: number) {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Entre de novo na sua conta.");
  return profileId ? `${data.session.user.id}/${profileId}` : data.session.user.id;
}
async function listFolder(path: string) {
  const names: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const part = await run<{ name: string }[]>(files().list(path, { limit: 1000, offset }));
    names.push(...part.map(item => item.name));
    if (part.length < 1000) return names;
  }
}
const listFiles = (profileId: number) => all<{ id: string; name: string }>((from, to) => supabase.from("health_files").select("id, name").eq("profile_id", profileId).order("id").range(from, to));
async function findFile(profileId: number, name: string) {
  const file = await run<{ id: string } | null>(supabase.from("health_files").select("id").eq("profile_id", profileId).eq("name", name).maybeSingle());
  if (!file) throw new Error("Este arquivo não está mais no fyt.");
  return { id: file.id, path: `${await folder(profileId)}/${file.id}` };
}
async function removeAllFiles() {
  const root = await folder();
  for (const profile of await listFolder(root)) {
    const names = await listFolder(`${root}/${profile}`);
    for (let i = 0; i < names.length; i += 100) await run(files().remove(names.slice(i, i + 100).map(name => `${root}/${profile}/${name}`)));
  }
}

async function exportAll() {
  const profiles = await run<D.Profile[]>(supabase.from("profiles").select("*").order("id"));
  const from = (table: string, id: number, columns = "*") => all<Record<string, unknown>>((start, end) => supabase.from(table).select(columns).eq("profile_id", id).order("id").range(start, end));
  return {
    exportedAt: Date.now(),
    version: 3,
    profiles: await Promise.all(profiles.map(async profile => ({
      profile,
      measurements: await from("body_measurements", profile.id),
      activity: await from("activity_logs", profile.id),
      sleep: await from("sleep_sessions", profile.id),
      recordedWorkouts: await from("recorded_workouts", profile.id),
      goals: await from("daily_goals", profile.id),
      workouts: await from("workout_sessions", profile.id, `${WORKOUT}, symptoms:workout_symptoms(*), substitutions:exercise_substitutions(*)`),
      fasts: await from("fasting_sessions", profile.id),
      templates: await from("workout_templates", profile.id),
      achievements: await from("achievements", profile.id),
      mealPlan: (await from("meal_plans", profile.id))[0] ?? null,
      health: { items: await from("health_items", profile.id), events: await from("health_events", profile.id), results: await from("lab_results", profile.id) },
      treatment: { plan: (await from("treatment_plans", profile.id))[0] ?? null, stock: await from("medication_stock", profile.id), doses: await from("dose_logs", profile.id), symptoms: await from("symptom_logs", profile.id) },
    }))),
  };
}

export const api = {
  profiles: {
    list: query("profiles", async (_: void) => {
      const rows = await run<D.Profile[]>(supabase.from("profiles").select("*").order("id"));
      // As duas etapas foram ligadas em outro aparelho: o banco esconde tudo até este entrar de novo com o código.
      if (!rows.length && !(await run<boolean>(supabase.rpc("mfa_ok")))) await supabase.auth.signOut({ scope: "local" });
      return rows;
    }),
    create: mutation((input: D.ProfileInput & { name: string }) => run<D.Profile>(supabase.from("profiles").insert(toDb(input)).select().single()), ["profiles"]),
    update: mutation(({ profileId, ...values }: D.ProfileInput & { profileId: number }) => run<D.Profile>(supabase.from("profiles").update(toDb(values)).eq("id", profileId).select().single()), ["profiles"]),
    exportAll,
    importBackup: mutation(async (backup: unknown) => {
      const summary = await run<D.ImportSummary>(supabase.rpc("import_backup", { p_backup: toDb(backup) }));
      await run(supabase.rpc("import_backup_sleep", { p_backup: toDb(backup) }));
      await run(supabase.rpc("import_backup_recorded", { p_backup: toDb(backup) }));
      await run(supabase.rpc("import_backup_tags", { p_backup: toDb(backup) }));
      await run(supabase.rpc("import_backup_treatment", { p_backup: toDb(backup) }));
      return summary;
    }, ["treatmentPlan", "stock", "doses", "symptoms", "profiles", "measurements", "activity", "sleep", "recordedWorkouts", "goals", "workouts", "workout", "workoutHistory", "fasts", "summary", "mealPlan", "healthItems", "healthEvents", "labResults"]),
    deleteAll: mutation(async (_: void) => { await removeAllFiles(); await run(supabase.from("profiles").delete().gt("id", 0)); }, []),
  },
  measurements: {
    list: query("measurements", recent<D.Measurement>("body_measurements", "recorded_at", 30)),
    add: mutation(({ profileId, data }: { profileId: number; data: D.MeasurementInput }) => run<D.Measurement>(supabase.from("body_measurements").insert(toDb({ profileId, ...data })).select().single()), ["measurements", "summary"]),
    update: mutation(({ measurementId, data }: { measurementId: number; data: D.MeasurementInput }) => run<D.Measurement>(supabase.from("body_measurements").update(toDb(data)).eq("id", measurementId).select().single()), ["measurements", "summary"]),
    remove: mutation(async ({ measurementId }: { measurementId: number }) => { await run(supabase.from("body_measurements").delete().eq("id", measurementId)); }, ["measurements", "summary"]),
  },
  activity: {
    list: query("activity", listActivity),
    // Mesma fonte e mesmo horário é o mesmo registro: importar o arquivo de novo atualiza, não duplica.
    save: mutation(async ({ profileId, rows }: { profileId: number; rows: D.ActivityInput[] }) => {
      const unique = [...new Map(rows.map(row => [`${row.source}:${row.recordedAt}`, row])).values()];
      if (unique.length) await run(supabase.from("activity_logs").upsert(unique.map(row => toDb({ profileId, ...row })), { onConflict: "profile_id,source,recorded_at" }));
      return unique.length;
    }, ["activity", "summary"]),
  },
  sleep: {
    list: query("sleep", recent<D.SleepSession>("sleep_sessions", "started_at", 60)),
  },
  recordedWorkouts: {
    list: query("recordedWorkouts", recent<D.RecordedWorkout>("recorded_workouts", "started_at", 200)),
    setTags: mutation(async ({ id, tags }: { id: number; tags: string[] }) => { await run(supabase.from("recorded_workouts").update({ tags }).eq("id", id)); }, ["recordedWorkouts"]),
  },
  goals: {
    latest: query("goals", ({ profileId }: ByProfile) => run<D.Goal | null>(supabase.from("daily_goals").select("*").eq("profile_id", profileId).order("effective_date", { ascending: false }).limit(1).maybeSingle())),
    save: mutation((input: D.GoalInput) => run<D.Goal>(supabase.from("daily_goals").upsert(toDb(input), { onConflict: "profile_id,effective_date" }).select().single()), ["goals"]),
  },
  dashboard: {
    summary: query("summary", async ({ profileId }: ByProfile) => {
      const [workouts, activity] = await Promise.all([
        run<NestedWorkout[]>(supabase.from("workout_sessions").select(WORKOUT).eq("profile_id", profileId).order("created_at", { ascending: false }).limit(30)),
        listActivity({ profileId, limit: 60 }),
      ]);
      const details = workouts.map(detail);
      return { sessions: details.map(item => item.session), workouts: details, activity };
    }),
  },
  workouts: {
    list: query("workouts", listWorkouts),
    /** Treinos guiados concluídos, com as séries, para comparar. */
    history: query("workoutHistory", async ({ profileId }: ByProfile) => (await run<NestedWorkout[]>(supabase.from("workout_sessions").select(WORKOUT).eq("profile_id", profileId).eq("status", "completed").order("created_at", { ascending: false }).limit(200))).map(detail)),
    get: query("workout", async ({ sessionId }: { sessionId: number }) => detail(await run<NestedWorkout>(supabase.from("workout_sessions").select(WORKOUT).eq("id", sessionId).single()))),
    create: mutation(({ session, exercises }: { session: D.NewSession; exercises: { exercise: D.NewExercise; sets: D.NewSet[] }[] }) => run<number>(supabase.rpc("create_workout", { p_session: toDb(session), p_exercises: toDb(exercises) })), ["workouts", "summary"]),
    updateSession: mutation(async ({ sessionId, values }: { sessionId: number; values: Partial<Pick<D.WorkoutSession, "status" | "startedAt" | "finishedAt" | "activeCalories" | "averageHeartRate" | "maxHeartRate" | "xpEarned" | "tags">> }) => { await run(supabase.from("workout_sessions").update(toDb(values)).eq("id", sessionId)); }, ["workout", "workouts", "workoutHistory", "summary"]),
    updateExercise: mutation(async ({ exerciseId, values }: { exerciseId: number; values: Partial<Pick<D.WorkoutExercise, "status" | "painBefore" | "painAfter" | "skipReason" | "skipNotes">> }) => { await run(supabase.from("workout_exercises").update(toDb(values)).eq("id", exerciseId)); }, ["workout", "summary"]),
    updateSet: mutation(async ({ setId, values }: { setId: number; values: Partial<Omit<D.ExerciseSet, "id" | "workoutExerciseId">> }) => { await run(supabase.from("exercise_sets").update(toDb(values)).eq("id", setId)); }, ["workout", "summary"]),
    replaceExercise: mutation((input: { sessionId: number; originalWorkoutExerciseId: number; reason: string; notes: string; replacement: D.NewExercise; sets: D.NewSet[] }) => run<number>(supabase.rpc("replace_exercise", { p_session_id: input.sessionId, p_original_id: input.originalWorkoutExerciseId, p_reason: input.reason, p_notes: input.notes, p_replacement: toDb(input.replacement), p_sets: toDb(input.sets) })), ["workout", "summary"]),
    addSymptom: mutation(async (input: D.SymptomInput) => { await run(supabase.from("workout_symptoms").insert(toDb(input))); }, []),
  },
  fasting: {
    list: query("fasts", recent<D.Fast>("fasting_sessions", "started_at", 30)),
    start: mutation((input: D.NewFast) => run<number>(supabase.rpc("start_fast", { p_fast: toDb(input) })), ["fasts"]),
    update: mutation(async ({ fastId, values }: { fastId: number; values: Partial<Pick<D.Fast, "status" | "endedAt" | "endReason" | "endGlucoseMgDl" | "symptoms" | "waterMl">> }) => { await run(supabase.from("fasting_sessions").update(toDb(values)).eq("id", fastId)); }, ["fasts"]),
  },
  mealPlan: {
    get: query("mealPlan", ({ profileId }: ByProfile) => run<D.SavedMealPlan | null>(supabase.from("meal_plans").select("*").eq("profile_id", profileId).maybeSingle())),
    save: mutation(async (input: { profileId: number; title: string; plan: MealPlan }) => { await run(supabase.from("meal_plans").upsert(toDb(input), { onConflict: "profile_id" })); }, ["mealPlan"]),
    remove: mutation(async ({ profileId }: ByProfile) => { await run(supabase.from("meal_plans").delete().eq("profile_id", profileId)); }, ["mealPlan"]),
  },
  treatment: {
    plan: {
      get: query("treatmentPlan", ({ profileId }: ByProfile) => run<D.TreatmentPlan | null>(supabase.from("treatment_plans").select("*").eq("profile_id", profileId).maybeSingle())),
      save: mutation(async ({ profileId, values }: { profileId: number; values: D.TreatmentPlanInput }) => { await run(supabase.from("treatment_plans").upsert(toDb({ profileId, ...values }), { onConflict: "profile_id" })); }, ["treatmentPlan"]),
    },
    doses: { list: query("doses", health<D.DoseLog>("dose_logs", "taken_at")), ...healthWrites<D.DoseInput>("dose_logs", "doses") },
    symptoms: { list: query("symptoms", health<D.SymptomLog>("symptom_logs", "recorded_at")), ...healthWrites<D.SymptomLogInput>("symptom_logs", "symptoms") },
    stock: { list: query("stock", health<D.StockEntry>("medication_stock", "created_at")), ...healthWrites<D.StockInput>("medication_stock", "stock", ["doses"]) },
  },
  push: {
    /** Chave pública dos avisos. Fica na função do servidor, para o código não depender dela. */
    key: async () => (await run<{ publicKey: string }>(supabase.functions.invoke("lembretes", { method: "GET" }))).publicKey,
    save: async (device: { endpoint: string; p256dh: string; auth: string }) => { await run(supabase.from("push_subscriptions").upsert(device, { onConflict: "user_id,endpoint" })); },
    remove: async (endpoint: string) => { await run(supabase.from("push_subscriptions").delete().eq("endpoint", endpoint)); },
    removeAll: async () => { await run(supabase.from("push_subscriptions").delete().gt("id", 0)); },
  },
  health: {
    items: { list: query("healthItems", health<D.HealthItem>("health_items", "created_at")), ...healthWrites<D.HealthItemInput & { done: boolean }>("health_items", "healthItems") },
    events: { list: query("healthEvents", health<D.HealthEvent>("health_events", "event_date")), ...healthWrites<D.HealthEventInput>("health_events", "healthEvents") },
    results: { list: query("labResults", health<D.LabResult>("lab_results", "collected_on")), ...healthWrites<D.LabResultInput>("lab_results", "labResults") },
    files: {
      list: query("healthFiles", async ({ profileId }: ByProfile) => (await listFiles(profileId)).map(file => file.name)),
      upload: mutation(async ({ profileId, picked }: { profileId: number; picked: File[] }) => {
        const path = await folder(profileId), failed: string[] = [];
        const known = new Map((await listFiles(profileId)).map(file => [file.name, file.id]));
        for (const file of picked) {
          const name = fileKey(file.name), saved = known.get(name), id = saved ?? crypto.randomUUID();
          try {
            await run(files().upload(`${path}/${id}`, file, { upsert: true, contentType: file.type }));
            if (saved) continue;
            const { error } = await supabase.from("health_files").insert({ id, profile_id: profileId, name });
            // Sem o nome registrado, o arquivo ficaria perdido na área privada.
            if (error) { await files().remove([`${path}/${id}`]); throw error; }
            known.set(name, id);
          } catch { failed.push(file.name); }
        }
        return { sent: picked.length - failed.length, failed };
      }, ["healthFiles"]),
      remove: mutation(async ({ profileId, name }: { profileId: number; name: string }) => {
        const { id, path } = await findFile(profileId, name);
        await run(files().remove([path]));
        await run(supabase.from("health_files").delete().eq("id", id));
      }, ["healthFiles"]),
      /** Endereço temporário, válido por cinco minutos. */
      link: async (profileId: number, name: string) => (await run<{ signedUrl: string }>(files().createSignedUrl((await findFile(profileId, name)).path, 300))).signedUrl,
    },
  },
};
