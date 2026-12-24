import { describe, expect, it } from "vitest";
import { parseMealPlan } from "./mealPlan";

const receita = { id: 1, nome: "Exemplo", proteina: "Frango", vegetal: "Abóbora", carboidrato: "Arroz", marmitas: 4, tag: "frango", tagLabel: "Frango", tempoPreparo: "30 min", dificuldade: "Fácil", ingredientes: ["1 kg de frango"], preparo: [{ titulo: "Assar", descricao: "200 °C" }] };

describe("parseMealPlan", () => {
  it("aceita plano com ou sem título", () => {
    expect(parseMealPlan({ receitas: [receita] }).title).toBe("Plano de marmitas");
    expect(parseMealPlan({ title: "Semana 1", plan: { receitas: [receita] } }).title).toBe("Semana 1");
  });
  it.each([null, [], {}, { receitas: [] }, { receitas: [{ nome: "x" }] }, { receitas: [{ ...receita, ingredientes: "sal" }] }, { receitas: [{ ...receita, preparo: undefined }] }, { receitas: [receita], condimentos: [{ categoria: "x" }] }])("recusa formato inválido %#", raw => {
    expect(() => parseMealPlan(raw)).toThrow();
  });
});
