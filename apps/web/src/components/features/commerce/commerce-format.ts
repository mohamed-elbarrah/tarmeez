import { dateLocale, numericLocale, type Locale } from "@/i18n/locale";

export const missingValue = "—";

function parseNumber(value: number | string | null) {
  if (value === null || (typeof value === "string" && !value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

const numberFormatter = new Intl.NumberFormat(numericLocale, { maximumFractionDigits: 20 });
const amountFormatter = new Intl.NumberFormat(numericLocale, { maximumFractionDigits: 2 });

export function formatNumber(value: number | string | null) {
  const number = parseNumber(value);
  return number === null ? missingValue : numberFormatter.format(number);
}

export function formatMoney(value: number | string | null, currency: string | null) {
  const amount = parseNumber(value);
  if (amount === null) return missingValue;
  if (!currency) return amountFormatter.format(amount);
  try {
    return new Intl.NumberFormat(numericLocale, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amountFormatter.format(amount)} ${currency}`;
  }
}

export function formatDate(value: string | null, locale: Locale, timeStyle?: "short") {
  if (!value) return missingValue;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return missingValue;
  // Keep the viewer's existing local timezone; the locale only changes presentation.
  return new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: "medium", timeStyle }).format(date);
}
