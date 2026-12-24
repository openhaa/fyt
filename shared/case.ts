/** O banco usa snake_case e as telas usam camelCase. O conteúdo destas chaves é livre e não é convertido. */
const opaque = new Set(["plan", "exercisePlan", "exercise_plan"]);

export const snakeKey = (key: string) => key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
export const camelKey = (key: string) => key.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

function convert(value: unknown, rename: (key: string) => string): unknown {
  if (Array.isArray(value)) return value.map(item => convert(item, rename));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [rename(key), opaque.has(key) ? item : convert(item, rename)]));
}

export const toDb = <T = Record<string, unknown>>(value: unknown) => convert(value, snakeKey) as T;
export const fromDb = <T>(value: unknown) => convert(value, camelKey) as T;
