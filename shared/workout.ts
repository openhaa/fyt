export type WorkoutLocation = "full_gym" | "limited_gym" | "home" | "pool" | "outdoor";
export type MetricType = "weight_reps" | "bodyweight_reps" | "duration" | "distance" | "mobility";
export type EquipmentKey = "treadmill" | "leg_press" | "leg_curl" | "row_machine" | "pulley" | "chest_press" | "cable" | "band" | "bench" | "pool";

export const equipmentOptions: Array<{ key: EquipmentKey; label: string }> = [
  { key: "treadmill", label: "Esteira" },
  { key: "leg_press", label: "Leg press" },
  { key: "leg_curl", label: "Flexora" },
  { key: "row_machine", label: "Remada máquina" },
  { key: "pulley", label: "Pulley" },
  { key: "chest_press", label: "Supino máquina" },
  { key: "cable", label: "Cabos" },
  { key: "band", label: "Elástico" },
  { key: "bench", label: "Banco" },
  { key: "pool", label: "Piscina" },
];

export const defaultEquipmentByLocation: Record<WorkoutLocation, EquipmentKey[]> = {
  full_gym: equipmentOptions.filter(item => item.key !== "pool").map(item => item.key),
  limited_gym: ["treadmill", "leg_press", "leg_curl", "row_machine", "pulley", "cable", "bench", "band"],
  home: ["band", "bench"],
  pool: ["pool"],
  outdoor: [],
};

export type ExerciseDefinition = {
  key: string;
  name: string;
  muscleGroup: string;
  equipment: string;
  category: "warmup" | "strength" | "shoulder" | "cardio" | "cooldown";
  metricType: MetricType;
  sets: number;
  reps: string;
  restSeconds: number;
  minutes: number;
  videoUrl: string;
  instructions: string[];
  safety: string;
  locations: WorkoutLocation[];
  shoulderDemand: "low" | "moderate" | "high";
};

export type WorkoutGeneratorInput = {
  durationMinutes: number | null;
  location: WorkoutLocation;
  completedWorkoutCount: number;
  shoulderPainLeft: number;
  shoulderPainRight: number;
  preGlucoseMgDl?: number | null;
  systolicBp?: number | null;
  diastolicBp?: number | null;
  fasting?: boolean;
  hasRedFlagSymptoms?: boolean;
  availableEquipment?: EquipmentKey[];
};

export type GeneratedWorkout = {
  title: string;
  focus: string;
  estimatedMinutes: number;
  cycle: 1 | 2 | 3;
  blocked: boolean;
  warnings: string[];
  exercises: ExerciseDefinition[];
};

const MAYO_COLLECTION = "https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046031";

export const exerciseLibrary: ExerciseDefinition[] = [
  {
    key: "treadmill-warmup", name: "Caminhada de aquecimento", muscleGroup: "Corpo inteiro", equipment: "Esteira",
    category: "warmup", metricType: "duration", sets: 1, reps: "5–8 min", restSeconds: 0, minutes: 6,
    videoUrl: "https://www.youtube.com/watch?v=njeZ29umqVE", locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Comece em ritmo confortável.", "Aumente gradualmente até perceber esforço leve a moderado.", "Mantenha postura alta e respiração contínua."],
    safety: "Sem inclinação acentuada no início; pare se houver tontura, fraqueza ou falta de ar incomum.",
  },
  {
    key: "pool-warmup", name: "Caminhada na água", muscleGroup: "Corpo inteiro", equipment: "Piscina rasa",
    category: "warmup", metricType: "duration", sets: 1, reps: "6–10 min", restSeconds: 0, minutes: 8,
    videoUrl: "https://www.youtube.com/watch?v=qBy0xZPoWFM", locations: ["pool"], shoulderDemand: "low",
    instructions: ["Caminhe em água na altura da cintura ao peito.", "Mantenha passos curtos e estáveis.", "Use os braços apenas em amplitude confortável."],
    safety: "Entre e saia da piscina com apoio; não prenda a respiração.",
  },
  {
    key: "march-warmup", name: "Marcha estacionária", muscleGroup: "Corpo inteiro", equipment: "Sem equipamento",
    category: "warmup", metricType: "duration", sets: 1, reps: "4–6 min", restSeconds: 0, minutes: 5,
    videoUrl: MAYO_COLLECTION, locations: ["home"], shoulderDemand: "low",
    instructions: ["Alterne os pés sem impacto.", "Balance os braços abaixo da linha dos ombros.", "Aumente o ritmo aos poucos."],
    safety: "Use uma parede ou cadeira para equilíbrio se necessário.",
  },
  {
    key: "leg-press", name: "Leg press sentado", muscleGroup: "Quadríceps, glúteos e posteriores", equipment: "Máquina leg press",
    category: "strength", metricType: "weight_reps", sets: 3, reps: "10–12", restSeconds: 75, minutes: 7,
    videoUrl: "https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/leg-press/vid-20084684", locations: ["full_gym", "limited_gym"], shoulderDemand: "low",
    instructions: ["Pés na largura dos ombros.", "Desça até perto de 90° sem tirar o quadril do banco.", "Empurre sem travar os joelhos."],
    safety: "Expire ao empurrar; mantenha joelhos alinhados aos pés.",
  },
  {
    key: "box-squat", name: "Agachamento no banco", muscleGroup: "Quadríceps e glúteos", equipment: "Banco ou cadeira firme",
    category: "strength", metricType: "bodyweight_reps", sets: 3, reps: "8–12", restSeconds: 75, minutes: 7,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "home", "outdoor", "limited_gym"], shoulderDemand: "low",
    instructions: ["Sente no banco de forma controlada.", "Mantenha os pés firmes e o peito alto.", "Levante expirando, sem impulso."],
    safety: "Use um banco estável e reduza a amplitude se houver desconforto no joelho.",
  },
  {
    key: "seated-leg-curl", name: "Flexora sentada", muscleGroup: "Posteriores de coxa", equipment: "Máquina flexora sentada",
    category: "strength", metricType: "weight_reps", sets: 3, reps: "10–12", restSeconds: 60, minutes: 6,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym"], shoulderDemand: "low",
    instructions: ["Ajuste o eixo da máquina ao joelho.", "Flexione de forma controlada.", "Retorne sem deixar a carga bater."],
    safety: "Não arqueie a lombar e não use impulso.",
  },
  {
    key: "glute-bridge", name: "Ponte de glúteos", muscleGroup: "Glúteos e posteriores", equipment: "Colchonete",
    category: "strength", metricType: "bodyweight_reps", sets: 3, reps: "10–15", restSeconds: 60, minutes: 6,
    videoUrl: MAYO_COLLECTION, locations: ["home", "outdoor", "full_gym", "limited_gym"], shoulderDemand: "low",
    instructions: ["Pés apoiados e joelhos flexionados.", "Eleve o quadril contraindo os glúteos.", "Desça devagar mantendo as costelas controladas."],
    safety: "Evite hiperestender a lombar; braços relaxados no chão.",
  },
  {
    key: "seated-row", name: "Remada sentada com apoio", muscleGroup: "Costas e bíceps", equipment: "Máquina de remada",
    category: "strength", metricType: "weight_reps", sets: 3, reps: "10–12", restSeconds: 75, minutes: 7,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym"], shoulderDemand: "low",
    instructions: ["Mantenha o peito apoiado quando possível.", "Puxe com cotovelos próximos ao corpo.", "Pare quando as mãos chegarem ao tronco sem levar o ombro à frente."],
    safety: "Use pegada neutra e amplitude sem dor; não encolha os ombros.",
  },
  {
    key: "band-row", name: "Remada com elástico", muscleGroup: "Costas e bíceps", equipment: "Faixa elástica",
    category: "strength", metricType: "bodyweight_reps", sets: 3, reps: "12–15", restSeconds: 60, minutes: 6,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Prenda a faixa em ponto seguro.", "Puxe os cotovelos para trás.", "Retorne lentamente sem perder postura."],
    safety: "Inspecione a faixa antes de usar e mantenha pegada neutra.",
  },
  {
    key: "neutral-lat-pulldown", name: "Puxada frontal neutra", muscleGroup: "Dorsais e bíceps", equipment: "Pulley com triângulo ou pegada neutra",
    category: "strength", metricType: "weight_reps", sets: 3, reps: "10–12", restSeconds: 75, minutes: 7,
    videoUrl: "https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/lat-pull-down/vid-20084683", locations: ["full_gym", "limited_gym"], shoulderDemand: "moderate",
    instructions: ["Eleve o peito sem arquear a lombar.", "Puxe à frente do corpo.", "Conduza os cotovelos para baixo e retorne devagar."],
    safety: "Nunca puxe atrás da nuca; pare antes de qualquer pinçamento no ombro.",
  },
  {
    key: "neutral-chest-press", name: "Supino máquina com pegada neutra", muscleGroup: "Peitoral e tríceps", equipment: "Máquina convergente com pegada neutra",
    category: "strength", metricType: "weight_reps", sets: 2, reps: "10–12", restSeconds: 75, minutes: 6,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym"], shoulderDemand: "moderate",
    instructions: ["Ajuste o banco para as mãos ficarem abaixo da linha dos ombros.", "Mantenha escápulas apoiadas.", "Empurre sem travar cotovelos e retorne até amplitude confortável."],
    safety: "Não deixe os cotovelos muito abertos; se houver dor, substitua por isometria na parede.",
  },
  {
    key: "wall-pushup", name: "Flexão na parede", muscleGroup: "Peitoral, tríceps e serrátil", equipment: "Parede",
    category: "strength", metricType: "bodyweight_reps", sets: 2, reps: "10–15", restSeconds: 60, minutes: 5,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "home", "outdoor", "limited_gym"], shoulderDemand: "low",
    instructions: ["Mãos um pouco abaixo dos ombros.", "Corpo alinhado da cabeça aos pés.", "Aproxime o peito e empurre a parede."],
    safety: "Use amplitude curta se o ombro incomodar; não eleve os ombros.",
  },
  {
    key: "cable-external-rotation", name: "Rotação externa leve", muscleGroup: "Manguito rotador", equipment: "Cabo leve ou elástico",
    category: "shoulder", metricType: "weight_reps", sets: 2, reps: "12–15 por lado", restSeconds: 45, minutes: 5,
    videoUrl: "https://www.youtube.com/watch?v=tnu9fXHhBis", locations: ["full_gym", "limited_gym", "home"], shoulderDemand: "low",
    instructions: ["Cotovelos junto ao tronco.", "Gire o antebraço para fora sem compensar o tronco.", "Use carga muito leve e movimento lento."],
    safety: "Exercício de controle, não de força máxima; mantenha dor no máximo em 2/10.",
  },
  {
    key: "wall-slide", name: "Deslizamento na parede", muscleGroup: "Serrátil e controle escapular", equipment: "Parede",
    category: "shoulder", metricType: "mobility", sets: 2, reps: "8–10", restSeconds: 45, minutes: 5,
    videoUrl: "https://www.youtube.com/watch?v=tnu9fXHhBis", locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Antebraços apoiados na parede.", "Deslize somente até a amplitude confortável.", "Mantenha pescoço relaxado."],
    safety: "Não force acima da cabeça; pare se a dor aumentar durante o movimento.",
  },
  {
    key: "pallof-press", name: "Pallof press", muscleGroup: "Core anti-rotação", equipment: "Cabo ou faixa elástica",
    category: "strength", metricType: "weight_reps", sets: 2, reps: "10 por lado", restSeconds: 45, minutes: 5,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym", "home"], shoulderDemand: "low",
    instructions: ["Fique de lado para o cabo.", "Pressione as mãos à frente do peito.", "Resista à rotação e retorne devagar."],
    safety: "Carga leve; não prenda a respiração.",
  },
  {
    key: "dead-bug", name: "Dead bug", muscleGroup: "Core", equipment: "Colchonete",
    category: "strength", metricType: "bodyweight_reps", sets: 2, reps: "8 por lado", restSeconds: 45, minutes: 5,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Mantenha a lombar confortável no colchonete.", "Alterne pernas e braços sem perder controle.", "Expire durante a extensão."],
    safety: "Se elevar os braços incomodar, mova somente as pernas.",
  },
  {
    key: "calf-raise", name: "Elevação de panturrilhas", muscleGroup: "Panturrilhas", equipment: "Máquina ou apoio firme",
    category: "strength", metricType: "weight_reps", sets: 3, reps: "12–15", restSeconds: 45, minutes: 5,
    videoUrl: MAYO_COLLECTION, locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Suba na ponta dos pés lentamente.", "Pause no alto.", "Desça de forma controlada."],
    safety: "Use apoio para equilíbrio; não faça em degrau instável.",
  },
  {
    key: "treadmill-cardio", name: "Cardio na esteira", muscleGroup: "Cardiorrespiratório", equipment: "Esteira",
    category: "cardio", metricType: "duration", sets: 1, reps: "8–20 min", restSeconds: 0, minutes: 12,
    videoUrl: "https://www.youtube.com/watch?v=njeZ29umqVE", locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Use ritmo em que ainda consiga falar frases curtas.", "Mantenha inclinação baixa no início.", "Reduza gradualmente nos dois minutos finais."],
    safety: "Não use o cálculo de calorias da máquina como medida clínica; acompanhe sintomas e Apple Watch.",
  },
  {
    key: "walk-cardio", name: "Caminhada contínua", muscleGroup: "Cardiorrespiratório", equipment: "Sem equipamento",
    category: "cardio", metricType: "duration", sets: 1, reps: "8–20 min", restSeconds: 0, minutes: 12,
    videoUrl: "https://www.youtube.com/watch?v=njeZ29umqVE", locations: ["full_gym", "limited_gym", "home", "outdoor"], shoulderDemand: "low",
    instructions: ["Caminhe em superfície plana e segura.", "Use ritmo em que ainda consiga falar frases curtas.", "Reduza o ritmo nos dois minutos finais."],
    safety: "Evite subidas intensas, especialmente em jejum; leve fonte de carboidrato conforme seu plano médico.",
  },
  {
    key: "pool-cardio", name: "Caminhada ou nado leve", muscleGroup: "Cardiorrespiratório", equipment: "Piscina",
    category: "cardio", metricType: "duration", sets: 1, reps: "12–25 min", restSeconds: 0, minutes: 18,
    videoUrl: "https://www.youtube.com/watch?v=qBy0xZPoWFM", locations: ["pool"], shoulderDemand: "low",
    instructions: ["Prefira caminhada na água ou pernada leve.", "Mantenha intensidade moderada.", "Descanse na borda sempre que necessário."],
    safety: "Evite braçadas acima da cabeça se os ombros estiverem doloridos; não nade sozinho.",
  },
  {
    key: "breathing-cooldown", name: "Volta à calma e respiração", muscleGroup: "Recuperação", equipment: "Sem equipamento",
    category: "cooldown", metricType: "duration", sets: 1, reps: "4–6 min", restSeconds: 0, minutes: 5,
    videoUrl: "https://www.youtube.com/watch?v=inpok4MKVLM", locations: ["full_gym", "limited_gym", "home", "pool", "outdoor"], shoulderDemand: "low",
    instructions: ["Reduza o ritmo gradualmente.", "Inspire pelo nariz e expire mais lentamente.", "Registre dor, esforço e sintomas ao final."],
    safety: "Não interrompa o exercício de forma abrupta após cardio moderado.",
  },
];

const cycles = [
  { title: "Treino A", focus: "Pernas + peitoral protegido + core", keys: ["leg-press", "seated-leg-curl", "neutral-chest-press", "pallof-press", "calf-raise", "cable-external-rotation"] },
  { title: "Treino B", focus: "Costas + posteriores + ombros terapêuticos", keys: ["seated-row", "neutral-lat-pulldown", "glute-bridge", "seated-leg-curl", "wall-slide", "dead-bug"] },
  { title: "Treino C", focus: "Corpo inteiro + estabilidade + condicionamento", keys: ["leg-press", "seated-row", "neutral-chest-press", "glute-bridge", "dead-bug", "wall-slide", "calf-raise"] },
] as const;

const equipmentRequirement: Partial<Record<string, EquipmentKey>> = {
  "treadmill-warmup": "treadmill",
  "pool-warmup": "pool",
  "leg-press": "leg_press",
  "seated-leg-curl": "leg_curl",
  "seated-row": "row_machine",
  "band-row": "band",
  "neutral-lat-pulldown": "pulley",
  "neutral-chest-press": "chest_press",
  "cable-external-rotation": "cable",
  "pallof-press": "cable",
  "treadmill-cardio": "treadmill",
  "pool-cardio": "pool",
};

function isAvailable(key: string, availableEquipment: EquipmentKey[]) {
  const requirement = equipmentRequirement[key];
  return !requirement || availableEquipment.includes(requirement);
}

function findExercise(key: string, location: WorkoutLocation, availableEquipment: EquipmentKey[]) {
  const exercise = exerciseLibrary.find(item => item.key === key && item.locations.includes(location) && isAvailable(item.key, availableEquipment));
  if (exercise) return exercise;
  const replacements: Record<string, string> = {
    "leg-press": "box-squat", "seated-leg-curl": "glute-bridge", "neutral-chest-press": "wall-pushup",
    "seated-row": "band-row", "neutral-lat-pulldown": "band-row", "pallof-press": "dead-bug",
  };
  return exerciseLibrary.find(item => item.key === replacements[key] && item.locations.includes(location) && isAvailable(item.key, availableEquipment));
}

export function evaluateWorkoutSafety(input: WorkoutGeneratorInput) {
  const warnings: string[] = [];
  let blocked = false;
  const shoulderPain = Math.max(input.shoulderPainLeft, input.shoulderPainRight);

  if (input.hasRedFlagSymptoms) {
    blocked = true;
    warnings.push("Não inicie o treino com dor no peito, tontura, desmaio, falta de ar incomum, alteração visual, fraqueza súbita ou palpitações persistentes.");
  }
  if (shoulderPain >= 6) {
    blocked = true;
    warnings.push("Dor no ombro em 6/10 ou mais: suspenda o treino de membros superiores e procure orientação profissional.");
  } else if (shoulderPain >= 3) {
    warnings.push("Dor no ombro acima do seu padrão: o treino removerá movimentos de demanda moderada e limitará amplitude.");
  }
  if (input.preGlucoseMgDl != null && input.preGlucoseMgDl < 70) {
    blocked = true;
    warnings.push("Glicemia abaixo de 70 mg/dL: trate a hipoglicemia conforme seu plano médico e reavalie antes de treinar.");
  } else if (input.preGlucoseMgDl != null && input.preGlucoseMgDl < 90) {
    warnings.push("Glicemia abaixo de 90 mg/dL: considere carboidrato de ação rápida e nova medição conforme orientação médica.");
  }
  if ((input.systolicBp ?? 0) >= 180 || (input.diastolicBp ?? 0) >= 110) {
    blocked = true;
    warnings.push("Pressão informada muito elevada: não inicie sem orientação do profissional que acompanha sua hipertensão.");
  }
  if (input.fasting) warnings.push("Treino em jejum: mantenha intensidade moderada, leve fonte de carboidrato e encerre diante de sintomas de hipoglicemia.");
  warnings.push("Respire continuamente; não faça força prendendo o ar e evite séries até a falha.");
  return { blocked, warnings };
}

export function generateWorkout(input: WorkoutGeneratorInput): GeneratedWorkout {
  const safety = evaluateWorkoutSafety(input);
  const cycleIndex = input.completedWorkoutCount % 3;
  const cycle = cycles[cycleIndex];
  const totalBudget = input.durationMinutes ?? 90;
  const availableEquipment = input.availableEquipment ?? defaultEquipmentByLocation[input.location];
  const shoulderPain = Math.max(input.shoulderPainLeft, input.shoulderPainRight);
  const warmupKey = input.location === "pool" ? "pool-warmup" : input.location === "home" ? "march-warmup" : "treadmill-warmup";
  const cardioKey = input.location === "pool" ? "pool-cardio" : "treadmill-cardio";
  const warmup = findExercise(warmupKey, input.location, availableEquipment) ?? exerciseLibrary.find(item => item.key === "march-warmup")!;
  const cooldown = exerciseLibrary.find(item => item.key === "breathing-cooldown")!;

  const candidates = cycle.keys
    .map(key => findExercise(key, input.location, availableEquipment))
    .filter((item): item is ExerciseDefinition => Boolean(item))
    .filter(item => shoulderPain < 3 || item.shoulderDemand === "low");
  const uniqueCandidates = Array.from(new Map(candidates.map(item => [item.key, item])).values());

  const cardio = findExercise(cardioKey, input.location, availableEquipment) ?? exerciseLibrary.find(item => item.key === "walk-cardio")!;
  const reserve = warmup.minutes + cooldown.minutes + (totalBudget >= 30 ? Math.min(cardio.minutes, Math.max(6, Math.round(totalBudget * 0.2))) : 0);
  let available = Math.max(8, totalBudget - reserve);
  const selected: ExerciseDefinition[] = [];
  for (const item of uniqueCandidates) {
    if (item.minutes <= available || selected.length < 2) {
      const sets = totalBudget < 35 && item.sets > 2 ? 2 : item.sets;
      selected.push({ ...item, sets, minutes: sets < item.sets ? Math.max(4, item.minutes - 2) : item.minutes });
      available -= item.minutes;
    }
  }

  const exercises = [warmup, ...selected];
  if (totalBudget >= 30) exercises.push({ ...cardio, minutes: Math.min(cardio.minutes, Math.max(6, Math.round(totalBudget * 0.2))), reps: `${Math.min(cardio.minutes, Math.max(6, Math.round(totalBudget * 0.2)))} min` });
  exercises.push(cooldown);
  const estimatedMinutes = exercises.reduce((sum, exercise) => sum + exercise.minutes, 0);

  return {
    title: `${cycle.title} · ${input.durationMinutes ? `${input.durationMinutes} min` : "completo"}`,
    focus: cycle.focus,
    estimatedMinutes,
    cycle: (cycleIndex + 1) as 1 | 2 | 3,
    blocked: safety.blocked,
    warnings: safety.warnings,
    exercises,
  };
}
