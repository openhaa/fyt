export type FastingProtocol = "14_10" | "16_8" | "18_6" | "20_4" | "custom";
export type FastingGoal = "adaptation" | "weight_loss" | "glycemic_routine" | "discipline" | "custom";

export const fastingProtocols = [
  { id: "14_10" as const, hours: 14, eatingHours: 10, title: "14:10", level: "Adaptação", objective: "Criar rotina e reduzir a janela alimentar sem grande restrição.", guidance: "Opção inicial preferencial para testar tolerância, sono e glicemia." },
  { id: "16_8" as const, hours: 16, eatingHours: 8, title: "16:8", level: "Intermediário", objective: "Consolidar uma janela alimentar mais organizada.", guidance: "Avance apenas após boa adaptação ao 14:10 e alinhamento profissional." },
  { id: "18_6" as const, hours: 18, eatingHours: 6, title: "18:6", level: "Avançado", objective: "Estratégia opcional para pessoas já adaptadas.", guidance: "Não é automaticamente melhor; exige liberação profissional no diabetes." },
  { id: "20_4" as const, hours: 20, eatingHours: 4, title: "20:4", level: "Restritivo", objective: "Janela alimentar muito curta e difícil de sustentar.", guidance: "Com diabetes, só deve ser considerado com acompanhamento clínico individual." },
  { id: "custom" as const, hours: null, eatingHours: null, title: "Personalizado", level: "Sob medida", objective: "Ajustar horários a uma orientação profissional específica.", guidance: "Defina duração, refeição final e treino com seu profissional de saúde." },
];

export type FastingSafetyInput = {
  protocol: FastingProtocol;
  plannedHours: number;
  hasDiabetes: boolean;
  hasHypertension: boolean;
  professionalClearance: boolean;
  medicationReviewed: boolean;
  preGlucoseMgDl?: number | null;
  hasSymptoms: boolean;
  intenseTrainingPlanned: boolean;
};

export function evaluateFastingSafety(input: FastingSafetyInput) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  if (input.hasSymptoms) blockers.push("Não inicie jejum com tontura, tremor, confusão, fraqueza, náusea, alteração visual ou mal-estar.");
  if (input.preGlucoseMgDl != null && input.preGlucoseMgDl < 70) blockers.push("Glicemia abaixo de 70 mg/dL exige tratamento da hipoglicemia conforme seu plano médico, não início de jejum.");
  else if (input.preGlucoseMgDl != null && input.preGlucoseMgDl < 90) blockers.push("Glicemia abaixo de 90 mg/dL é uma margem conservadora para não iniciar o jejum sem orientação individual.");
  if (input.hasDiabetes && !input.medicationReviewed) blockers.push("Confirme com o profissional que acompanha seu diabetes como ajustar alimentação e medicação antes de iniciar.");
  if (input.hasDiabetes && input.plannedHours > 14 && !input.professionalClearance) blockers.push("Protocolos acima de 14 horas ficam bloqueados até registrar liberação profissional.");
  if (input.plannedHours >= 18) warnings.push("Jejuns de 18 horas ou mais são avançados e não demonstram benefício automático superior aos protocolos mais sustentáveis.");
  if (input.plannedHours >= 20) warnings.push("O protocolo 20:4 concentra alimentação em janela curta e pode dificultar hidratação, proteína, fibras e medicação.");
  if (input.intenseTrainingPlanned) warnings.push("Evite treino intenso durante o jejum; prefira intensidade leve a moderada, monitore sintomas e carregue carboidrato de ação rápida.");
  if (input.hasHypertension) warnings.push("Mantenha hidratação e não altere o horário do anti-hipertensivo sem orientação médica.");
  warnings.push("Água, café sem açúcar e chá sem calorias podem ser opções, desde que compatíveis com sua orientação e tolerância.");
  return { allowed: blockers.length === 0, blockers, warnings };
}

export function formatFastingTime(milliseconds: number) {
  const safe = Math.max(0, milliseconds);
  const totalSeconds = Math.floor(safe / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

