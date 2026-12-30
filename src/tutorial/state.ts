/** O que a pessoa já viu e o que escolheu ver no menu. Vale para a conta, com cópia no aparelho. */
export type TutorialState = { since: number; off: boolean; seen: string[] };
export type MenuChoice = { at: number; hidden: string[] };
export type Prefs = { tutorial: TutorialState; menu: MenuChoice };

type Loose = Record<string, unknown> | null | undefined;
const strings = (value: unknown) => Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string"))] : [];

/** Aceita qualquer coisa que venha do aparelho ou da conta, mesmo ausente ou estragada. */
export function cleanPrefs(value: unknown): Prefs {
  const { tutorial, menu } = (value ?? {}) as { tutorial?: Loose; menu?: Loose };
  return {
    tutorial: { since: Number(tutorial?.since) || 0, off: tutorial?.off === true, seen: strings(tutorial?.seen) },
    menu: { at: Number(menu?.at) || 0, hidden: strings(menu?.hidden) },
  };
}

/** Junta os dois lados. `since` marca o último recomeço, e o mais novo vale sozinho; no menu, vale a última escolha. */
export function mergePrefs(a: Prefs, b: Prefs): Prefs {
  const tutorial = a.tutorial.since !== b.tutorial.since
    ? (a.tutorial.since > b.tutorial.since ? a : b).tutorial
    : { since: a.tutorial.since, off: a.tutorial.off || b.tutorial.off, seen: [...new Set([...a.tutorial.seen, ...b.tutorial.seen])].sort() };
  return { tutorial, menu: b.menu.at > a.menu.at ? b.menu : a.menu };
}
