const integer = new Intl.NumberFormat("en");
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

export const count = (value: number | null) => value == null ? "—" : integer.format(value);
export const compactCount = (value: number) => compact.format(value);
export const shortDate = (date: string) => dateLabel.format(new Date(`${date}T00:00:00Z`));
export const money = (value: number | null, currency: string | null) => value == null || !currency ? "—" : new Intl.NumberFormat("en", {
  style: "currency", currency, currencyDisplay: "code",
}).format(value / 10 ** new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits!);
export const signed = (value: number, fractionDigits = 0) => new Intl.NumberFormat("en", { signDisplay: "exceptZero", maximumFractionDigits: fractionDigits }).format(value);

export function compactMoney(minor: number | null, currency: string | null) {
  if (minor == null || !currency) return "—";
  const options = { style: "currency", currency, currencyDisplay: "code" } as const;
  const digits = new Intl.NumberFormat("en", options).resolvedOptions().maximumFractionDigits ?? 2;
  return new Intl.NumberFormat("en", { ...options, notation: "compact", maximumFractionDigits: 2 }).format(minor / 10 ** digits);
}
