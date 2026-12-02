import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { SallaConnectionResult } from "@/components/features/connections/SallaConnectionResult";
import { getRouteLocale } from "../../../../_route-locale";
import { routeMetadata } from "../../../../_route-metadata";

export function generateMetadata({ params }: PageProps<"/[locale]/connections/salla/result">) {
  return routeMetadata(params, "sallaResult");
}

export default async function SallaConnectionResultRoute({ params }: PageProps<"/[locale]/connections/salla/result">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Routes.loading" });

  return (
    <Suspense fallback={
      <main className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center px-6">
        <p role="status" className="text-sm text-muted-foreground">{t("sallaResult")}</p>
      </main>
    }>
      <SallaConnectionResult />
    </Suspense>
  );
}
