import { dateLocale, numericLocale, type Locale } from "@/i18n/locale";

const integer = new Intl.NumberFormat(numericLocale);
const compact = new Intl.NumberFormat(numericLocale, { notation: "compact", maximumFractionDigits: 1 });

export const count = (value: number | null) => value == null ? "—" : integer.format(value);
export const compactCount = (value: number) => compact.format(value);
export const shortDate = (date: string, locale: Locale = "en") => new Intl.DateTimeFormat(dateLocale(locale), { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
export const money = (value: number | null, currency: string | null) => value == null || !currency ? "—" : new Intl.NumberFormat(numericLocale, {
  style: "currency", currency, currencyDisplay: "code",
}).format(value / 10 ** new Intl.NumberFormat(numericLocale, { style: "currency", currency }).resolvedOptions().maximumFractionDigits!);
export const signed = (value: number, fractionDigits = 0) => new Intl.NumberFormat(numericLocale, { signDisplay: "exceptZero", maximumFractionDigits: fractionDigits }).format(value);

export function compactMoney(minor: number | null, currency: string | null) {
  if (minor == null || !currency) return "—";
  const options = { style: "currency", currency, currencyDisplay: "code" } as const;
  const digits = new Intl.NumberFormat(numericLocale, options).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat(numericLocale, { ...options, notation: "compact", maximumFractionDigits: 2 }).format(minor / 10 ** digits);
}
