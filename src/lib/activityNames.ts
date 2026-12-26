const names: Record<string, string> = {
  walking: "Caminhada", running: "Corrida", cycling: "Bicicleta", swimming: "Natação", hiking: "Trilha", yoga: "Ioga",
  elliptical: "Elíptico", rowing: "Remo", traditional_strength_training: "Musculação", functional_strength_training: "Treino funcional",
};
export const activityName = (activity: string) => names[activity] ?? "Treino";
