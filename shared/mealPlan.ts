export type Receita = {
  id: number; nome: string; proteina: string; vegetal: string; carboidrato: string; marmitas: number;
  tag: "frango" | "bovino" | "peixe" | "vegetariano"; tagLabel: string; imagem?: string; tempoPreparo: string; dificuldade: string;
  ingredientes: string[]; preparo: { titulo: string; descricao: string }[]; dicas?: string;
};

export type MealPlan = {
  descricao?: string;
  porcao?: { label: string; peso: string }[];
  marmitasPorDia?: number;
  receitas: Receita[];
  itensNaoCongelar?: { item: string; uso: string }[];
  condimentos?: { categoria: string; itens: string[] }[];
  dicasCongelamento?: { titulo: string; descricao: string }[];
};

const text = (value: unknown) => typeof value === "string" && value.trim() !== "";
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const listOf = (value: unknown, check: (item: Record<string, unknown>) => boolean) => value === undefined || (Array.isArray(value) && value.every(item => isObject(item) && check(item)));
const texts = (value: unknown) => Array.isArray(value) && value.every(text);

/** Confere um arquivo de plano antes de salvar, para a tela nunca quebrar com um formato inesperado. */
export function parseMealPlan(raw: unknown): { title: string; plan: MealPlan } {
  const source = isObject(raw) && isObject(raw.plan) ? raw.plan : raw;
  const valid = isObject(source) && Array.isArray(source.receitas) && source.receitas.length > 0
    && listOf(source.receitas, item => text(item.nome) && text(item.proteina) && text(item.vegetal) && text(item.carboidrato)
      && typeof item.marmitas === "number" && item.marmitas >= 0 && texts(item.ingredientes)
      && listOf(item.preparo ?? null, step => text(step.titulo) && text(step.descricao)))
    && listOf(source.porcao, item => text(item.label) && text(item.peso))
    && listOf(source.itensNaoCongelar, item => text(item.item) && text(item.uso))
    && listOf(source.condimentos, item => text(item.categoria) && texts(item.itens))
    && listOf(source.dicasCongelamento, item => text(item.titulo) && text(item.descricao));
  if (!valid) throw new Error("Este arquivo não é um plano de marmitas válido.");
  // A pasta não pode ter o nome de uma tela, senão o GitHub Pages muda o endereço dela.
  // Só imagens do próprio aplicativo: um arquivo de plano não pode apontar para outro site.
  const receitas = (source.receitas as Receita[]).map(({ imagem, ...receita }) => typeof imagem === "string" && /^\/ilustracoes\/[a-z0-9-]+\.webp$/.test(imagem) ? { ...receita, imagem } : receita);
  return { title: isObject(raw) && text(raw.title) ? String(raw.title) : "Plano de marmitas", plan: { ...source, receitas } as unknown as MealPlan };
}
