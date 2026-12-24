// Completa um backup do site antigo (fit.ynfra.pro/ajustes) com os exercícios, séries e trocas de cada treino,
// que o botão "Exportar" de lá não inclui. Só lê: nada é alterado no site antigo.
// Uso: node tools/historico-completo.mjs backup.json [endereço]
// Os sintomas registrados durante treinos não saem por aqui: o site antigo não tem consulta para eles.
import { readFile, writeFile } from "node:fs/promises";

const [file, base = "https://fit.ynfra.pro"] = process.argv.slice(2);
if (!file) { console.error("Informe o arquivo de backup."); process.exit(1); }
const backup = JSON.parse(await readFile(file, "utf8"));

async function query(name, input) {
  const response = await fetch(`${base}/api/trpc/health.${name}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`);
  if (!response.ok) throw new Error(`${name}: o site respondeu ${response.status}`);
  return (await response.json()).result.data.json;
}

let count = 0;
for (const entry of backup.profiles) {
  const { householdKey } = entry.profile;
  if (!householdKey) throw new Error("O backup não traz a chave da família; exporte de novo em Ajustes.");
  for (const workout of entry.workouts) {
    const detail = await query("workouts.get", { householdKey, sessionId: workout.id });
    workout.exercises = detail?.exercises ?? [];
    workout.substitutions = await query("workouts.listSubstitutions", { householdKey, sessionId: workout.id });
    count += 1;
  }
}
// A chave dá acesso aos dados no site antigo e não faz falta no arquivo final.
for (const entry of backup.profiles) delete entry.profile.householdKey;
const output = file.replace(/(\.json)?$/i, "-completo.json");
await writeFile(output, JSON.stringify(backup));
console.log(`${count} treino(s) completados em ${output}`);
