export type GoalRecommendationInput = {
  recentActivity: Array<{ activeCalories?: number | null; exerciseMinutes?: number | null; standHours?: number | null; steps?: number | null }>;
  current?: { moveCalories: number; exerciseMinutes: number; standHours: number; steps: number } | null;
};

export type RecommendedGoals = {
  moveCalories: number;
  exerciseMinutes: number;
  standHours: number;
  steps: number;
  waterMl: number;
  sleepHours: number;
  weeklyWorkoutDays: number;
  weeklyAerobicMinutes: number;
  rationale: string;
};

function average(values: Array<number | null | undefined>) {
  const available = values.filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  return available.length ? available.reduce((sum, value) => sum + value, 0) / available.length : null;
}

function rounded(value: number, step: number) { return Math.round(value / step) * step; }

export function recommendGoals({ recentActivity, current }: GoalRecommendationInput): RecommendedGoals {
  if (recentActivity.length < 7) {
    return { moveCalories: current?.moveCalories ?? 350, exerciseMinutes: current?.exerciseMinutes ?? 30, standHours: current?.standHours ?? 10, steps: current?.steps ?? 6000, waterMl: 2500, sleepHours: 7.5, weeklyWorkoutDays: 3, weeklyAerobicMinutes: 150, rationale: "Metas iniciais conservadoras até existir pelo menos uma semana de dados consistentes." };
  }
  const calories = average(recentActivity.map(item => item.activeCalories));
  const exercise = average(recentActivity.map(item => item.exerciseMinutes));
  const stand = average(recentActivity.map(item => item.standHours));
  const steps = average(recentActivity.map(item => item.steps));
  const moveCalories = Math.max(250, Math.min(750, rounded((calories ?? current?.moveCalories ?? 350) * 1.05, 10)));
  const exerciseMinutes = Math.max(20, Math.min(60, rounded((exercise ?? current?.exerciseMinutes ?? 30) * 1.05, 5)));
  const standHours = Math.max(8, Math.min(12, Math.round(stand ?? current?.standHours ?? 10)));
  const stepGoal = Math.max(4000, Math.min(10000, rounded((steps ?? current?.steps ?? 6000) * 1.05, 250)));
  return { moveCalories, exerciseMinutes, standHours, steps: stepGoal, waterMl: 2500, sleepHours: 7.5, weeklyWorkoutDays: 3, weeklyAerobicMinutes: 150, rationale: "Sugestão baseada na média recente com progressão pequena de 5%, limitada a uma faixa conservadora." };
}

