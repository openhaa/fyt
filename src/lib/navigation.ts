import { Activity, ChefHat, Gauge, HeartPulse, LayoutDashboard, Scale, Settings, Syringe, TimerReset, Zap } from "lucide-react";

export const navigation = [
  { label: "Início", path: "/", icon: LayoutDashboard },
  { label: "Treino", path: "/treino", icon: Zap },
  { label: "Jejum", path: "/jejum", icon: TimerReset },
  { label: "Corpo", path: "/corpo", icon: Scale },
  { label: "Tratamento", path: "/tratamento", icon: Syringe },
  { label: "Histórico de saúde", path: "/saude", icon: HeartPulse },
  { label: "Atividade", path: "/atividade", icon: Activity },
  { label: "Metas", path: "/metas", icon: Gauge },
  { label: "Marmitas", path: "/marmitas", icon: ChefHat },
  { label: "Ajustes", path: "/ajustes", icon: Settings },
];

/** Início e Ajustes nunca saem do menu: sem eles não haveria como trazer as outras telas de volta. */
export const alwaysInMenu = ["/", "/ajustes"];
