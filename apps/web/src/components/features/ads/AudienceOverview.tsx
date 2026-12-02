"use client";

import { useTranslations } from "next-intl";
import type { AdsAnalyticsView } from "./ads-analytics-view";

const dimensions = ["age", "gender", "device", "region"] as const;

export function AudienceOverview({ report }: { report: AdsAnalyticsView }) {
  const t = useTranslations("Ads.audience");
  return <div className="mt-5 space-y-4">
    <div><h3 className="text-sm font-semibold">{t("profile")}</h3><p className="mt-1 text-xs text-muted-foreground">{t("noData")}</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {dimensions.map((dimension) => <article key={dimension} className="min-w-0 rounded-xl border border-violet-200/80 bg-violet-50/55 p-3 shadow-sm dark:border-violet-400/20 dark:bg-violet-950/15">
        <h4 className="text-sm font-semibold">{t(`dimension.${dimension}`)}</h4>
        <p className="grid min-h-40 place-items-center text-center text-sm text-muted-foreground">{report.audienceBreakdown.available ? t("noRecords") : t("notReported")}</p>
      </article>)}
    </div>
  </div>;
}
