import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { MetaConnectionResult } from "@/components/features/connections/MetaConnectionResult";
import { getRouteLocale } from "../../../../_route-locale";
import { routeMetadata } from "../../../../_route-metadata";

export function generateMetadata({ params }: PageProps<"/[locale]/connections/meta/result">) {
  return routeMetadata(params, "metaResult");
}

export default async function MetaConnectionResultPage({ params }: PageProps<"/[locale]/connections/meta/result">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Routes.loading" });

  return (
    <Suspense fallback={
      <main className="mx-auto max-w-xl px-6 py-16" role="status">
        <span className="sr-only">{t("metaResult")}</span>
        <div aria-hidden="true" className="h-40 rounded-2xl bg-muted motion-safe:animate-pulse" />
      </main>
    }>
      <MetaConnectionResult />
    </Suspense>
  );
}
