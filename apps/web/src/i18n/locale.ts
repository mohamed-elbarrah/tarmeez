export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const numericLocale = "en-US";

export function direction(locale: Locale) {
  return locale === "ar" ? "rtl" : "ltr";
}

export function dateLocale(locale: Locale) {
  return locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : numericLocale;
}
