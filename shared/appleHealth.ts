export type AppleHealthRecord = { type: string; value: number; unit: string; startDate: string };
export type AppleHealthDay = {
  date: string;
  steps?: number;
  activeCalories?: number;
  exerciseMinutes?: number;
  standHours?: number;
  distanceKm?: number;
  restingHeartRate?: number;
  averageHeartRate?: number;
  maxHeartRate?: number;
  bloodGlucoseMgDl?: number;
  vo2Max?: number;
};

export function aggregateAppleHealth(records: AppleHealthRecord[], maxDays = 60): AppleHealthDay[] {
  const days = new Map<string, Record<string, number[]>>();
  for (const record of records) {
    const date = record.startDate.slice(0, 10);
    if (!date) continue;
    const bucket = days.get(date) ?? {};
    const add = (key: string, value: number) => { bucket[key] = [...(bucket[key] ?? []), value]; };
    if (record.type.endsWith("StepCount")) add("steps", record.value);
    else if (record.type.endsWith("ActiveEnergyBurned")) add("activeCalories", record.value);
    else if (record.type.endsWith("AppleExerciseTime")) add("exerciseMinutes", record.value);
    else if (record.type.endsWith("AppleStandTime")) add("standMinutes", record.value);
    else if (record.type.endsWith("DistanceWalkingRunning")) add("distanceKm", record.unit === "m" ? record.value / 1000 : record.value);
    else if (record.type.endsWith("RestingHeartRate")) add("restingHeartRate", record.value);
    else if (record.type.endsWith("HeartRate")) add("heartRate", record.value);
    else if (record.type.endsWith("BloodGlucose")) add("bloodGlucoseMgDl", record.value);
    else if (record.type.endsWith("VO2Max")) add("vo2Max", record.value);
    days.set(date, bucket);
  }
  const sum = (values?: number[]) => values?.reduce((total, value) => total + value, 0);
  const average = (values?: number[]) => values?.length ? sum(values)! / values.length : undefined;
  return Array.from(days.entries()).sort(([a], [b]) => b.localeCompare(a)).slice(0, maxDays).map(([date, values]) => ({
    date,
    steps: sum(values.steps) ? Math.round(sum(values.steps)!) : undefined,
    activeCalories: sum(values.activeCalories),
    exerciseMinutes: sum(values.exerciseMinutes) ? Math.round(sum(values.exerciseMinutes)!) : undefined,
    standHours: sum(values.standMinutes) ? Math.round(sum(values.standMinutes)! / 60) : undefined,
    distanceKm: sum(values.distanceKm),
    restingHeartRate: average(values.restingHeartRate) ? Math.round(average(values.restingHeartRate)!) : undefined,
    averageHeartRate: average(values.heartRate) ? Math.round(average(values.heartRate)!) : undefined,
    maxHeartRate: values.heartRate?.length ? Math.round(Math.max(...values.heartRate)) : undefined,
    bloodGlucoseMgDl: average(values.bloodGlucoseMgDl),
    vo2Max: average(values.vo2Max),
  }));
}

