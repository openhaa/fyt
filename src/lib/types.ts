import type { FastingGoal, FastingProtocol } from "@shared/fasting";
import type { MetricType, WorkoutLocation } from "@shared/workout";
import type { MealPlan } from "@shared/mealPlan";
import type { Category, DatePrecision } from "@shared/health";
import type { Intensity, Site, Symptom } from "@shared/treatment";

type N = number | null;
type T = string | null;

export type Profile = {
  id: number; name: string; isDefault: boolean; birthDate: T; sex: "male" | "female" | "other" | "not_informed";
  heightCm: N; initialWeightKg: N; experience: "beginner" | "intermediate" | "advanced";
  shoulderPainLeft: number; shoulderPainRight: number; hasDiabetes: boolean; hasHypertension: boolean;
  hasShoulderBursitis: boolean; medicalClearance: boolean; fastingProfessionalClearance: boolean;
  medications: T; notes: T; createdAt: string; updatedAt: string;
};
export type ProfileInput = Partial<Omit<Profile, "id" | "createdAt" | "updatedAt">>;

type MeasureKey =
  | "weightKg" | "bmi" | "bodyFatPct" | "fatMassKg" | "leanMassKg" | "skeletalMusclePct" | "skeletalMuscleKg" | "muscleMassPct" | "muscleMassKg"
  | "visceralFat" | "waterPct" | "waterKg" | "metabolismKcal" | "obesityPct" | "neckCm" | "shoulderCm" | "chestCm" | "waistCm"
  | "leftArmCm" | "rightArmCm" | "leftForearmCm" | "rightForearmCm" | "upperAbdomenCm" | "lowerAbdomenCm" | "leftThighCm"
  | "rightThighCm" | "leftCalfCm" | "rightCalfCm" | "hipCm";
export type Measurement = { id: number; profileId: number; recordedAt: number; source: "manual" | "apple_health"; notes: T; createdAt: string } & Record<MeasureKey, N>;
export type MeasurementInput = { recordedAt: number; notes?: T } & Partial<Record<MeasureKey, N>>;

export type ActivitySource = "manual" | "apple_health" | "apple_watch" | "strava" | "scale";
type ActivityKey =
  | "steps" | "activeCalories" | "exerciseMinutes" | "standHours" | "distanceKm" | "restingHeartRate" | "averageHeartRate"
  | "maxHeartRate" | "hrvMs" | "respiratoryRate" | "sleepHours" | "bloodGlucoseMgDl" | "systolicBp" | "diastolicBp" | "vo2Max";
export type ActivityLog = { id: number; profileId: number; recordedAt: number; source: ActivitySource; notes: T; createdAt: string } & Record<ActivityKey, N>;
export type ActivityInput = { recordedAt: number; source: ActivitySource; notes?: T } & Partial<Record<ActivityKey, N>>;

export type SleepSession = {
  id: number; profileId: number; source: "manual" | "apple_health"; sleepDate: string; startedAt: number; endedAt: number;
  deepMinutes: number; coreMinutes: number; remMinutes: number; unspecifiedMinutes: number; awakeMinutes: number;
  minHeartRate: N; averageHeartRate: N; hrvMs: N; respiratoryRate: N; wristTemperatureC: N;
};

export type RecordedWorkout = {
  id: number; profileId: number; sourceApp: string; activity: string; title: T; startedAt: number; durationSeconds: number;
  activeCalories: N; distanceKm: N; averageHeartRate: N; maxHeartRate: N; tags: string[];
};

export type Goal = {
  id: number; profileId: number; effectiveDate: string; moveCalories: number; exerciseMinutes: number; standHours: number; steps: number;
  waterMl: number; sleepHours: number; weeklyWorkoutDays: number; weeklyAerobicMinutes: number; targetWeightKg: N; notes: T;
};
export type GoalInput = Omit<Goal, "id">;

export type WorkoutSession = {
  id: number; profileId: number; title: string; location: WorkoutLocation; equipmentNotes: T; plannedDurationMinutes: N;
  startedAt: N; finishedAt: N; status: "planned" | "active" | "completed" | "cancelled"; focus: T; preGlucoseMgDl: N; postGlucoseMgDl: N;
  preSystolicBp: N; preDiastolicBp: N; shoulderPainLeftBefore: N; shoulderPainRightBefore: N; activeCalories: N; averageHeartRate: N;
  maxHeartRate: N; xpEarned: number; notes: T; tags: string[]; createdAt: string; updatedAt: string;
};
export type ExerciseSet = {
  id: number; workoutExerciseId: number; setNumber: number; plannedReps: N; completedReps: N; weightKg: N; durationSeconds: N;
  distanceMeters: N; inclinePct: N; speedKmh: N; rpe: N; completed: boolean; completedAt: N; notes: T;
};
export type SkipReason = "equipment" | "fatigue" | "pain" | "shoulder_discomfort" | "medical_guidance" | "other";
export type WorkoutExercise = {
  id: number; sessionId: number; exerciseKey: string; name: string; muscleGroup: string; equipment: T; videoUrl: T; position: number;
  plannedSets: number; plannedReps: T; plannedRestSeconds: number; metricType: MetricType;
  status: "pending" | "ready" | "active" | "completed" | "skipped"; skipReason: SkipReason | null; skipNotes: T; painBefore: N; painAfter: N;
  sets: ExerciseSet[];
};
export type WorkoutDetail = { session: WorkoutSession; exercises: WorkoutExercise[] };
export type NewExercise = Pick<WorkoutExercise, "exerciseKey" | "name" | "muscleGroup" | "equipment" | "videoUrl" | "position" | "plannedSets" | "plannedReps" | "plannedRestSeconds" | "metricType">;
export type NewSet = { setNumber: number; plannedReps: N };
export type NewSession = Pick<WorkoutSession, "profileId" | "title" | "location"> & Partial<Pick<WorkoutSession, "equipmentNotes" | "plannedDurationMinutes" | "focus" | "preGlucoseMgDl" | "preSystolicBp" | "preDiastolicBp" | "shoulderPainLeftBefore" | "shoulderPainRightBefore" | "notes" | "tags">>;
export type SymptomInput = { sessionId: number; exerciseId: N; recordedAt: number; symptom: string; intensity: number; actionTaken: string; notes: T };

export type Fast = {
  id: number; profileId: number; protocol: FastingProtocol; goal: FastingGoal; plannedHours: number; startedAt: number; plannedEndAt: number;
  endedAt: N; status: "active" | "completed" | "ended_early" | "cancelled"; preGlucoseMgDl: N; endGlucoseMgDl: N; waterMl: number;
  symptoms: T; endReason: T; trainedDuringFast: boolean; notes: T;
};
export type NewFast = Pick<Fast, "profileId" | "protocol" | "goal" | "plannedHours" | "startedAt" | "plannedEndAt"> & Partial<Pick<Fast, "preGlucoseMgDl" | "trainedDuringFast" | "notes">>;

export type SavedMealPlan = { id: number; profileId: number; title: string; plan: MealPlan };
export type ImportSummary = Record<"profiles" | "measurements" | "activity" | "goals" | "workouts" | "fasts" | "achievements" | "health", number>;

export type HealthItemKind = "condition" | "medication" | "allergy" | "surgery" | "family" | "alert";
export type HealthItem = { id: number; profileId: number; kind: HealthItemKind; title: string; detail: T; since: T; done: boolean; position: number };
export type HealthItemInput = Pick<HealthItem, "kind" | "title" | "detail" | "since">;
export type HealthEvent = {
  id: number; profileId: number; eventDate: string; datePrecision: DatePrecision; category: Category; title: string; summary: T; place: T;
  professional: T; cid: T; daysOff: N; highlight: boolean; documents: string[]; tags: string[];
};
export type HealthEventInput = Omit<HealthEvent, "id" | "profileId">;
export type LabResult = { id: number; profileId: number; collectedOn: string; marker: string; value: number; unit: string; refLow: N; refHigh: N; lab: T; notes: T };
export type LabResultInput = Omit<LabResult, "id" | "profileId">;

export type TreatmentPlan = {
  id: number; profileId: number; medication: string; intervalDays: number; nextDoseMg: N; nextDoseFrom: T; notes: T;
  reminderOn: boolean; reminderTime: string; timeZone: string;
};
export type TreatmentPlanInput = Omit<TreatmentPlan, "id" | "profileId">;
export type StockEntry = { id: number; profileId: number; medication: string; doseMg: number; volumeMl: N; split: boolean; quantity: number; lot: T; expiresOn: T; outOfFridgeOn: T; notes: T };
export type StockInput = Omit<StockEntry, "id" | "profileId">;
export type DoseLog = { id: number; profileId: number; stockId: N; takenAt: number; medication: string; doseMg: number; site: Site | null; notes: T };
export type DoseInput = Omit<DoseLog, "id" | "profileId">;
export type SymptomLog = { id: number; profileId: number; recordedAt: number; symptom: Symptom; intensity: Intensity; notes: T };
export type SymptomLogInput = Omit<SymptomLog, "id" | "profileId">;
