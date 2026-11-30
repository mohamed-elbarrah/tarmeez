import type { catalogs } from "./catalogs";
import type { Locale } from "./locale";

declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: (typeof catalogs)["en"];
  }
}
