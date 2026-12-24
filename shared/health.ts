/** Regras do histórico de saúde: catálogo de exames, situação de cada resultado e índices calculados. */

export type Marker = { key: string; label: string; unit: string; group: string; about: string; decimals?: number };

const m = (key: string, label: string, unit: string, group: string, about: string): Marker => ({ key, label, unit, group, about });

export const markers: Marker[] = [
  m("hba1c", "Hemoglobina glicada (HbA1c)", "%", "Açúcar no sangue", "Média da glicose nos últimos dois a três meses."),
  m("glicose", "Glicose em jejum", "mg/dL", "Açúcar no sangue", "Açúcar no sangue no momento da coleta."),
  m("glicose_pos", "Glicose 2h após refeição", "mg/dL", "Açúcar no sangue", "Açúcar no sangue duas horas depois de comer."),
  m("insulina", "Insulina em jejum", "µUI/mL", "Açúcar no sangue", "Hormônio que leva o açúcar do sangue para as células."),
  m("colesterol", "Colesterol total", "mg/dL", "Colesterol e gorduras", "Soma de todas as frações do colesterol."),
  m("ldl", "Colesterol LDL", "mg/dL", "Colesterol e gorduras", "Fração ligada ao acúmulo de placas nas artérias. A meta depende do risco cardiovascular de cada pessoa."),
  m("hdl", "Colesterol HDL", "mg/dL", "Colesterol e gorduras", "Fração considerada protetora."),
  m("vldl", "Colesterol VLDL", "mg/dL", "Colesterol e gorduras", "Fração que transporta triglicérides."),
  m("triglicerides", "Triglicérides", "mg/dL", "Colesterol e gorduras", "Gordura no sangue, sensível à alimentação e ao álcool."),
  m("hemoglobina", "Hemoglobina", "g/dL", "Hemograma e ferro", "Proteína que transporta oxigênio. Valores baixos indicam anemia."),
  m("hematocrito", "Hematócrito", "%", "Hemograma e ferro", "Parte do sangue ocupada por glóbulos vermelhos."),
  m("hemacias", "Hemácias", "milhões/mm³", "Hemograma e ferro", "Quantidade de glóbulos vermelhos."),
  m("vcm", "VCM", "fL", "Hemograma e ferro", "Tamanho médio das hemácias. Costuma cair quando falta ferro."),
  m("hcm", "HCM", "pg", "Hemograma e ferro", "Hemoglobina média por hemácia."),
  m("rdw", "RDW", "%", "Hemograma e ferro", "Variação no tamanho das hemácias."),
  m("ferritina", "Ferritina", "ng/mL", "Hemograma e ferro", "Reserva de ferro do corpo. Também sobe em inflamações."),
  m("ferro", "Ferro sérico", "µg/dL", "Hemograma e ferro", "Ferro circulando no sangue."),
  m("leucocitos", "Leucócitos", "/mm³", "Hemograma e ferro", "Células de defesa."),
  m("neutrofilos", "Neutrófilos", "/mm³", "Hemograma e ferro", "Defesa contra bactérias."),
  m("eosinofilos", "Eosinófilos", "/mm³", "Hemograma e ferro", "Costumam subir em alergias e verminoses."),
  m("plaquetas", "Plaquetas", "mil/mm³", "Hemograma e ferro", "Participam da coagulação."),
  m("creatinina", "Creatinina", "mg/dL", "Rins", "Sobe quando os rins filtram menos."),
  m("ureia", "Ureia", "mg/dL", "Rins", "Resíduo eliminado pelos rins."),
  m("albumina_creatinina", "Albumina/creatinina na urina", "mg/g", "Rins", "Perda de proteína na urina, sinal precoce de lesão renal."),
  m("microalbuminuria", "Microalbuminúria 24h", "mg/24h", "Rins", "Proteína perdida na urina em um dia."),
  m("acido_urico", "Ácido úrico", "mg/dL", "Rins", "Em excesso, favorece gota e cálculo renal."),
  m("sodio", "Sódio", "mmol/L", "Rins", "Equilíbrio de líquidos do corpo."),
  m("potassio", "Potássio", "mmol/L", "Rins", "Importante para músculos e coração."),
  m("tgo", "TGO (AST)", "U/L", "Fígado", "Enzima do fígado e dos músculos."),
  m("tgp", "TGP (ALT)", "U/L", "Fígado", "Enzima do fígado. Sobe quando há inflamação ou gordura no órgão."),
  m("ggt", "Gama-GT", "U/L", "Fígado", "Enzima do fígado e das vias biliares."),
  m("fosfatase", "Fosfatase alcalina", "U/L", "Fígado", "Enzima do fígado e dos ossos."),
  m("vitamina_d", "Vitamina D", "ng/mL", "Vitaminas e minerais", "Importante para ossos e músculos."),
  m("vitamina_b12", "Vitamina B12", "pg/mL", "Vitaminas e minerais", "Nervos e formação do sangue. A metformina pode reduzi-la."),
  m("acido_folico", "Ácido fólico", "ng/mL", "Vitaminas e minerais", "Formação das células do sangue."),
  m("zinco", "Zinco", "µg/dL", "Vitaminas e minerais", "Imunidade e cicatrização."),
  m("calcio", "Cálcio total", "mg/dL", "Vitaminas e minerais", "Ossos, músculos e nervos."),
  m("calcio_ionico", "Cálcio iônico", "mmol/L", "Vitaminas e minerais", "Parte ativa do cálcio."),
  m("tsh", "TSH", "µUI/mL", "Hormônios", "Principal exame da tireoide."),
  m("t4_livre", "T4 livre", "ng/dL", "Hormônios", "Hormônio da tireoide."),
  m("t3_livre", "T3 livre", "pg/mL", "Hormônios", "Hormônio ativo da tireoide."),
  m("testosterona", "Testosterona total", "ng/dL", "Hormônios", "Varia com horário da coleta, sono e peso."),
  m("estradiol", "Estradiol", "pg/mL", "Hormônios", "Hormônio sexual."),
  m("prolactina", "Prolactina", "ng/mL", "Hormônios", "Hormônio da hipófise."),
  m("cortisol", "Cortisol", "µg/dL", "Hormônios", "Hormônio do estresse, varia com o horário."),
  m("fsh", "FSH", "mUI/mL", "Hormônios", "Hormônio que regula ovários e testículos."),
  m("lh", "LH", "mUI/mL", "Hormônios", "Hormônio que regula ovários e testículos."),
  m("pth", "PTH", "pg/mL", "Hormônios", "Regula o cálcio."),
  m("shbg", "SHBG", "nmol/L", "Hormônios", "Proteína que transporta os hormônios sexuais."),
  m("psa", "PSA total", "ng/mL", "Outros", "Marcador da próstata."),
  m("pcr", "Proteína C reativa", "mg/dL", "Outros", "Sobe em inflamações e infecções."),
  m("homocisteina", "Homocisteína", "µmol/L", "Outros", "Relacionada a vitaminas do complexo B."),
  m("fibrinogenio", "Fibrinogênio", "mg/dL", "Outros", "Coagulação e inflamação."),
  m("cpk", "CPK", "U/L", "Outros", "Enzima dos músculos, sobe após exercício intenso."),
];

export const calculated: Marker[] = [
  m("homa_ir", "HOMA-IR", "", "Açúcar no sangue", "Estimativa de resistência à insulina, a partir da glicose e da insulina de jejum da mesma coleta."),
  m("nao_hdl", "Colesterol não HDL", "mg/dL", "Colesterol e gorduras", "Colesterol total menos o HDL."),
  m("etfg", "Filtração renal estimada (eTFG)", "mL/min/1,73 m²", "Rins", "Quanto os rins filtram, estimado pela creatinina, idade e sexo (CKD-EPI 2021)."),
  m("fib4", "FIB-4", "", "Fígado", "Triagem do risco de fibrose no fígado, a partir de idade, TGO, TGP e plaquetas. Abaixo de 1,30 o risco é baixo."),
];

const catalog = new Map([...markers, ...calculated].map(item => [item.key, item]));
/** Exame fora do catálogo aparece com o nome que a pessoa digitou. */
export const markerInfo = (key: string): Marker => catalog.get(key) ?? m(key, key, "", "Outros", "");
export const groups = ["Açúcar no sangue", "Colesterol e gorduras", "Hemograma e ferro", "Rins", "Fígado", "Vitaminas e minerais", "Hormônios", "Outros"];

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
/** Aceita o nome do catálogo digitado sem acento ou com outra caixa. */
export const markerKey = (label: string) => markers.find(item => plain(item.label) === plain(label) || item.key === plain(label))?.key ?? label.trim();

type Value = number | null;
export type Result = { marker: string; collectedOn: string; value: number; unit: string; refLow: Value; refHigh: Value; calculated?: boolean };

export type Status = "low" | "normal" | "high" | "unknown";
export function status({ value, refLow, refHigh }: Pick<Result, "value" | "refLow" | "refHigh">): Status {
  if (refLow === null && refHigh === null) return "unknown";
  if (refLow !== null && value < refLow) return "low";
  if (refHigh !== null && value > refHigh) return "high";
  return "normal";
}

export function ageOn(birthDate: string, date: string) {
  const [by, bm, bd] = birthDate.split("-").map(Number), [y, mo, d] = date.split("-").map(Number);
  return y - by - (mo < bm || (mo === bm && d < bd) ? 1 : 0);
}

/** CKD-EPI 2021, creatinina em mg/dL, para adultos. */
export function egfr(creatinine: number, age: number, sex: "male" | "female") {
  const k = sex === "female" ? 0.7 : 0.9, a = sex === "female" ? -0.241 : -0.302;
  return 142 * Math.min(creatinine / k, 1) ** a * Math.max(creatinine / k, 1) ** -1.2 * 0.9938 ** age * (sex === "female" ? 1.012 : 1);
}
export const homaIr = (glucose: number, insulin: number) => glucose * insulin / 405;
export const fib4 = (age: number, ast: number, alt: number, platelets: number) => age * ast / (platelets * Math.sqrt(alt));

type Person = { birthDate: string | null; sex: string };
/** Índices calculados para cada data em que há todos os exames necessários. */
export function derive(results: Result[], person: Person): Result[] {
  const dates = new Map<string, Record<string, number>>();
  for (const item of results) dates.set(item.collectedOn, { ...dates.get(item.collectedOn), [item.marker]: item.value });
  const output: Result[] = [];
  for (const [collectedOn, v] of dates) {
    const add = (marker: string, value: number, refLow: Value, refHigh: Value) => {
      if (Number.isFinite(value)) output.push({ marker, collectedOn, value, unit: markerInfo(marker).unit, refLow, refHigh, calculated: true });
    };
    const age = person.birthDate ? ageOn(person.birthDate, collectedOn) : null;
    if (v.glicose && v.insulina) add("homa_ir", homaIr(v.glicose, v.insulina), null, null);
    if (v.colesterol && v.hdl) add("nao_hdl", v.colesterol - v.hdl, null, null);
    if (v.creatinina && age !== null && age >= 18 && (person.sex === "male" || person.sex === "female")) add("etfg", egfr(v.creatinina, age, person.sex), 60, null);
    // O FIB-4 é menos confiável abaixo de 35 anos; por isso não é calculado.
    if (v.tgo && v.tgp && v.plaquetas && age !== null && age >= 35) add("fib4", fib4(age, v.tgo, v.tgp, v.plaquetas), null, 1.3);
  }
  return output;
}

export type Series = { marker: Marker; points: Result[]; latest: Result; previous: Result | null; status: Status };
export function buildSeries(results: Result[]): Series[] {
  const byMarker = new Map<string, Result[]>();
  for (const item of results) byMarker.set(item.marker, [...byMarker.get(item.marker) ?? [], item]);
  const order = [...markers, ...calculated].map(item => item.key);
  const rank = (key: string) => { const index = order.indexOf(key); return index < 0 ? order.length : index; };
  return [...byMarker].map(([key, items]) => {
    const points = [...items].sort((a, b) => a.collectedOn.localeCompare(b.collectedOn));
    const latest = points[points.length - 1];
    return { marker: markerInfo(key), points, latest, previous: points[points.length - 2] ?? null, status: status(latest) };
  }).sort((a, b) => groups.indexOf(a.marker.group) - groups.indexOf(b.marker.group) || rank(a.marker.key) - rank(b.marker.key) || a.marker.label.localeCompare(b.marker.label, "pt-BR"));
}

/** Posição de 0 a 100 na barra em que a faixa de referência ocupa o terço do meio. */
export function rangePosition({ value, refLow, refHigh }: Pick<Result, "value" | "refLow" | "refHigh">) {
  if (refLow === null && refHigh === null) return null;
  const low = refLow ?? 0, high = refHigh ?? Math.max(low * 2, 1);
  const span = high - low || 1;
  return Math.max(2, Math.min(98, 100 / 3 + (value - low) / span * (100 / 3)));
}

/** Marcas do eixo em números redondos que cobrem todos os valores. */
export function niceTicks(values: number[], count = 4) {
  const min = Math.min(...values), max = Math.max(...values);
  const raw = (max - min || Math.abs(max) * 0.2 || 1) / count, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(item => item * power).find(item => item >= raw)!;
  const first = Math.floor(min / step), last = Math.max(Math.ceil(max / step), first + 1);
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(10)));
}

export type FollowUp = { label: string; months: number; last: string | null; due: boolean };
/**
 * Acompanhamento de quem tem diabetes tipo 2, conforme o protocolo do Ministério da Saúde (PCDT, 2024):
 * glicada a cada 6 meses; lipídios, rins, olhos e pés uma vez por ano.
 */
export function diabetesFollowUps(results: Pick<Result, "marker" | "collectedOn">[], events: { eventDate: string; title: string }[], today: string): FollowUp[] {
  const lab = (...keys: string[]) => results.filter(item => keys.includes(item.marker)).map(item => item.collectedOn).sort().pop() ?? null;
  const event = (pattern: RegExp) => events.filter(item => pattern.test(plain(item.title))).map(item => item.eventDate).sort().pop() ?? null;
  const build = (label: string, months: number, last: string | null): FollowUp => {
    const limit = new Date(`${today}T12:00:00Z`);
    limit.setUTCMonth(limit.getUTCMonth() - months);
    return { label, months, last, due: !last || last < limit.toISOString().slice(0, 10) };
  };
  return [
    build("Hemoglobina glicada", 6, lab("hba1c")),
    build("Colesterol e triglicérides", 12, lab("ldl", "triglicerides")),
    build("Creatinina", 12, lab("creatinina")),
    build("Albumina na urina", 12, lab("albumina_creatinina", "microalbuminuria")),
    build("Exame de fundo de olho", 12, event(/fundo de olho|fundoscopia|retinografia|mapeamento de retina/)),
    build("Avaliação dos pés", 12, event(/avaliacao dos pes|pe diabetico|monofilamento/)),
  ];
}

export const categories = {
  lab: "Exame de sangue e urina", imaging: "Exame de imagem", cardio: "Coração", sleep: "Sono", procedure: "Procedimento", consultation: "Consulta",
  prescription: "Receita", certificate: "Atestado", occupational: "Saúde ocupacional", dental: "Dentista", vaccine: "Vacina", diagnosis: "Diagnóstico", other: "Outro",
} as const;
export type Category = keyof typeof categories;
export type DatePrecision = "day" | "month" | "year";

export function formatDay(date: string, precision: DatePrecision = "day") {
  const [y, mo, d] = date.split("-");
  return precision === "year" ? y : precision === "month" ? `${mo}/${y}` : `${d}/${mo}/${y}`;
}
export function formatValue(value: number) {
  const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
  return value.toLocaleString("pt-BR", { maximumFractionDigits: digits });
}
/** Aceita vírgula decimal. Vazio vira nulo; texto inválido vira NaN. */
export const parseNumber = (text: string) => text.trim() === "" ? null : Number(text.trim().replace(",", "."));

/** O armazenamento não aceita acentos nem símbolos no caminho. O mesmo nome sempre gera o mesmo caminho. */
export const fileKey = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_");
