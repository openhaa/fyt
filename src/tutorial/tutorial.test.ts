import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { freshSteps, guides, guidesFor, reviewSteps, routeGuides } from "./guides";
import { cleanPrefs, mergePrefs, type Prefs } from "./state";

const prefs = (tutorial: Partial<Prefs["tutorial"]>, menu: Partial<Prefs["menu"]> = {}) => cleanPrefs({ tutorial, menu });
const root = new URL("../", import.meta.url);
const source = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx")).map(name => readFileSync(new URL(name.replaceAll("\\", "/"), root), "utf8")).join("\n");

describe("o que já foi visto", () => {
  it("junta o celular e o computador", () => {
    expect(mergePrefs(prefs({ seen: ["inicio"] }), prefs({ seen: ["treino", "inicio"], off: true })).tutorial).toEqual({ since: 0, off: true, seen: ["inicio", "treino"] });
  });
  it("o recomeço mais novo vale sozinho, dos dois lados", () => {
    const old = prefs({ since: 1, seen: ["inicio"], off: true }), fresh = prefs({ since: 2, seen: ["corpo"] });
    for (const merged of [mergePrefs(old, fresh), mergePrefs(fresh, old)]) expect(merged.tutorial).toEqual(fresh.tutorial);
  });
  it("no menu vale a última escolha", () => {
    const old = prefs({}, { at: 1, hidden: ["/jejum"] }), fresh = prefs({}, { at: 2, hidden: [] });
    for (const merged of [mergePrefs(old, fresh), mergePrefs(fresh, old)]) expect(merged.menu.hidden).toEqual([]);
  });
  it("dados ausentes ou estragados não quebram", () => {
    expect(cleanPrefs({ tutorial: { seen: "x" }, menu: null })).toEqual(cleanPrefs(undefined));
  });
});

describe("textos", () => {
  it("cabem no balão", () => {
    for (const [id, guide] of Object.entries(guides)) for (const step of guide.steps) {
      expect(step.title.length, `${id}: ${step.title}`).toBeLessThanOrEqual(40);
      expect(step.text.length, `${id}: ${step.title}`).toBeLessThanOrEqual(150);
    }
  });
  it("todo alvo existe no código das telas", () => {
    // Campos criados a partir de uma lista têm o id montado: "#saude-title" vem de `saude-${field.key}`.
    const field = (id: string) => source.includes(`id="${id}"`) || ([["saude-", "key: \""], ["measure-", "key: \""], ["activity-", "[\""], ["goal-", "[\""]] as const).some(([prefix, before]) => id.startsWith(prefix) && source.includes(`${before}${id.slice(prefix.length)}"`));
    const missing = Object.entries(guides).flatMap(([id, guide]) => [guide.needs, ...guide.steps.flatMap(step => [step.target, step.tap === true ? undefined : step.tap, ...Object.keys(step.example ?? {})])].flat()
      .filter(target => target && !(target.startsWith("#") ? field(target.slice(1)) : source.includes(`data-tour="${target}"`) || source.includes(`tour="${target}"`))).map(target => `${id}: ${target}`));
    expect(missing).toEqual([]);
  });
  it("todo guia pertence a uma tela ou a um diálogo", () => {
    expect(Object.keys(guides).filter(id => !routeGuides.includes(id) && !source.includes(`guide="${id}"`))).toEqual([]);
    expect(routeGuides.filter(id => !guides[id])).toEqual([]);
  });
});

describe("o que aparece", () => {
  it("assunto comum é explicado uma vez só, e volta ao rever", () => {
    const has = (steps: { once?: string }[]) => steps.filter(step => step.once === "salvar").length;
    expect(has(freshSteps(guides.corpo, []))).toBe(1);
    expect(has(freshSteps(guides.corpo, ["c:salvar"]))).toBe(0);
    expect(has(reviewSteps(["corpo", "metas"]))).toBe(1);
  });
  it("com um diálogo aberto, a tela de trás não é explicada", () => {
    expect(guidesFor("/corpo", null, true)).toEqual([]);
    expect(guidesFor("/corpo", "form-aplicacao", true)).toEqual(["form-aplicacao"]);
  });
});
