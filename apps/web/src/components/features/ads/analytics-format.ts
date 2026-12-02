import { numericLocale } from "@/i18n/locale";
import { count, signed } from "./overview-format";

export function apiNumber(value: string | null | undefined): number | null {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function apiCount(value: string | null | undefined): string {
  const parsed = apiNumber(value);
  return parsed === null ? "—" : count(parsed);
}

export function apiMoney(value: string | null, currency: string | null): string {
  const parsed = apiNumber(value);
  if (parsed === null || !currency) return "—";
  try {
    return new Intl.NumberFormat(numericLocale, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      maximumFractionDigits: 2,
    }).format(parsed);
  } catch {
    return `${parsed.toLocaleString(numericLocale, { maximumFractionDigits: 2 })} ${currency}`;
  }
}

export function apiCompactMoney(value: string | null, currency: string | null): string {
  const parsed = apiNumber(value);
  if (parsed === null || !currency) return "—";
  try {
    return new Intl.NumberFormat(numericLocale, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(parsed);
  } catch {
    return apiMoney(value, currency);
  }
}

export function apiCompactNumber(value: string | null): string {
  const parsed = apiNumber(value);
  if (parsed === null) return "—";
  return new Intl.NumberFormat(numericLocale, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(parsed);
}

export function apiDifference(current: string | null, previous: string | null): string | null {
  const currentValue = apiNumber(current);
  const previousValue = apiNumber(previous);
  return currentValue === null || previousValue === null
    ? null
    : signed(currentValue - previousValue, 2);
}

export function apiRatio(value: string | null): string {
  const parsed = apiNumber(value);
  return parsed === null
    ? "—"
    : `${new Intl.NumberFormat(numericLocale, { maximumFractionDigits: 2 }).format(parsed)}×`;
}
