import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type routes from "@/i18n/messages/en/routes.json";
import { getRouteLocale } from "./_route-locale";

export async function routeMetadata(
  params: Promise<{ locale: string }>,
  key: keyof typeof routes.metadata,
): Promise<Metadata> {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Routes.metadata" });
  return { title: t(key) };
}
