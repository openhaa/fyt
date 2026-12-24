const pad = (value: number) => String(value).padStart(2, "0");

/** Dia no fuso do aparelho (AAAA-MM-DD). toISOString() daria o dia em UTC, que muda às 21h no Brasil. */
export const localDateKey = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Valor para campos datetime-local, também no fuso do aparelho. */
export const localDateTimeValue = (date = new Date()) => `${localDateKey(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
