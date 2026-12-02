"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import PieCenter from "@/components/charts/pie-center";
import PieChart from "@/components/charts/pie-chart";
import PieTicks from "@/components/charts/pie-ticks";
import { direction, type Locale } from "@/i18n/locale";
import type { AdsAnalyticsView } from "./ads-analytics-view";
import { goalResultValue } from "./ads-analytics-view";
import { apiCount, apiDifference } from "./analytics-format";
import { platformPalette, type AdPlatformName } from "./platform-palette";
import { AudienceOverview } from "./AudienceOverview";
import RadialCenter from "@/components/charts/radial-center";
import RadialChart from "@/components/charts/radial-chart";
import RadialLegend from "@/components/charts/radial-legend";
import RadialRingBar from "@/components/charts/radial-ring-bar";

type View = "results" | "sources" | "audience";

const goalSurface: Record<string, string> = {
  SALES: "border-amber-200/80 bg-amber-50/55 dark:border-amber-400/20 dark:bg-amber-950/15",
  LEADS: "border-violet-200/80 bg-violet-50/55 dark:border-violet-400/20 dark:bg-violet-950/15",
  TRAFFIC: "border-sky-200/80 bg-sky-50/55 dark:border-sky-400/20 dark:bg-sky-950/15",
  AWARENESS: "border-orange-200/80 bg-orange-50/55 dark:border-orange-400/20 dark:bg-orange-950/15",
  ENGAGEMENT: "border-pink-200/80 bg-pink-50/55 dark:border-pink-400/20 dark:bg-pink-950/15",
  APP_PROMOTION: "border-emerald-200/80 bg-emerald-50/55 dark:border-emerald-400/20 dark:bg-emerald-950/15",
  UNKNOWN: "border-muted bg-muted/20",
};

export function ReportedResultsPanel({ report }: { report: AdsAnalyticsView }) {
  const t = useTranslations("Ads.results");
  const tAds = useTranslations("Ads");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const [view, setView] = useState<View>("results");

  return (
    <section dir={dir} aria-labelledby="ads-reported-results" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
          <h2 id="ads-reported-results" className="mt-1.5 text-lg font-semibold">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("description")}</p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">{t("campaignsDays", { campaigns: apiCount(String(report.totals.campaignCount)), days: apiCount(String(report.days.length)) })}</span>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-lg bg-muted/50 p-1" role="tablist" aria-label={t("view")}>
        {(["results", "sources", "audience"] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={view === item} onClick={() => setView(item)} className="min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground aria-selected:bg-background aria-selected:text-foreground aria-selected:shadow-sm">{t(`tabs.${item}`)}</button>)}
      </div>

      {view === "results" && <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {report.goals.map((goal) => {
          const result = goalResultValue(goal.goal, goal.totals);
          const change = apiDifference(result, goalResultValue(goal.goal, goal.previousTotals));
          const platformResults = report.campaigns.filter((campaign) => campaign.goal === goal.goal).reduce((rows, campaign) => {
            const existing = rows.find((row) => row.platform === campaign.platform);
            const value = goalResultValue(campaign.goal, campaign.totals);
            if (value === null) return rows;
            if (existing) existing.value += Number(value);
            else rows.push({ platform: campaign.platform, value: Number(value) });
            return rows;
          }, [] as Array<{ platform: keyof typeof platformColorName; value: number }>);
          const chartData = platformResults.map(({ platform, value }) => ({ label: tAds(`platforms.${platform}`), value, color: platformPalette[platformColorName[platform]] }));
          const chartLabel = t(`metric.${goal.goal}`);
          return <article key={`${goal.goal}:${goal.dataSource}`} className={`min-w-0 rounded-xl border p-4 shadow-sm ${goalSurface[goal.goal] ?? goalSurface.UNKNOWN}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{tAds(`goals.${goal.goal}`)}</h3>
              <Badge variant={goal.dataSource === "MOCK" ? "outline" : "secondary"} className="rounded-full text-[10px]">{tAds(`dataSource.${goal.dataSource}`)}</Badge>
            </div>
            <p dir="ltr" className="mt-2 text-2xl font-semibold tabular-nums">{apiCount(result)}</p>
            <p className="text-xs text-muted-foreground">{chartLabel}</p>
            {change !== null
              ? <p dir="ltr" className={`mt-3 text-xs font-medium ${Number(result) - Number(goalResultValue(goal.goal, goal.previousTotals)) >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{change} {t("previous")}</p>
              : <p className="mt-3 text-xs text-muted-foreground">{t("changeUnavailable")}</p>}
            <p className="mt-3 border-t border-current/10 pt-3 text-xs text-muted-foreground">{t("goalCampaigns", { count: apiCount(String(goal.totals.campaignCount)) })}</p>
            {chartData.length > 0 && <div dir="ltr" className="mt-3 flex justify-center"><PieChart data={chartData} size={170} innerRadius={48} hoverOffset={7} padAngle={0.018}><PieTicks count={72} hoverEffect="tick" strokeWidth={3} sliceGap={1} /><PieCenter defaultLabel={chartLabel} formatOptions={{ notation: "compact", maximumFractionDigits: 1 }} /></PieChart></div>}
            {chartData.length > 0 && <ul aria-label={t("platformBreakdown", { goal: tAds(`goals.${goal.goal}`) })} className="mt-2 space-y-1.5 border-t border-current/10 pt-3 text-xs">{chartData.map((item) => <li key={item.label} className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-1.5"><span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />{item.label}</span><span dir="ltr" className="shrink-0 tabular-nums text-muted-foreground">{apiCount(String(item.value))}</span></li>)}</ul>}
          </article>;
        })}
        {report.goals.length === 0 && <p className="sm:col-span-2 xl:col-span-3 rounded-lg bg-muted/20 px-4 py-12 text-center text-sm text-muted-foreground">{t("noOutcome")}</p>}
      </div>}
      {view === "sources" && <SourcesView report={report} />}
      {view === "audience" && <AudienceOverview report={report} />}
    </section>
  );
}

function SourcesView({ report }: { report: AdsAnalyticsView }) {
  const t = useTranslations("Ads.results");
  const tAds = useTranslations("Ads");
  return <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(["SALES", "LEADS", "TRAFFIC", "AWARENESS"] as const).map((goal) => {
    const rows: Array<{ label: string; value: number; color: string }> = [];
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const series = rows.map((row, index) => ({ dataKey: `source${index}`, label: row.label, color: row.color, emphasize: true }));
    const data = [{ goal, ...Object.fromEntries(rows.map((row, index) => [`source${index}`, row.value])) }];
    return <article key={goal} className="min-w-0 rounded-xl border border-muted bg-muted/20 p-3 shadow-sm">
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">{tAds(`goals.${goal}`)}</h3><span className="text-[11px] text-muted-foreground">{t("sourceRanking")}</span></div>
      <p className="mt-1 text-xl font-semibold tabular-nums" dir="ltr">{rows.length ? apiCount(String(total)) : "—"}</p>
      <p className="text-[11px] text-muted-foreground">{t(`metric.${goal}`)}</p>
      {rows.length ? <div dir="ltr" className="mt-3 flex justify-center"><RadialChart data={data} xDataKey="goal" series={series} orientation="angular" angleType="band" startAngle={-90} endAngle={90} maxValue={total} ringGap={0} fitArc layout={{ center: 0.62, bandInner: 0.66, bandOuter: 0.9 }}><RadialRingBar cornerRadius={4} segmentGap={3} track trackOpacity={0.08} /><RadialCenter>{() => <><span className="text-lg font-semibold tabular-nums">{apiCount(String(total))}</span><span className="text-[10px] text-muted-foreground">{t(`metric.${goal}`)}</span></>}</RadialCenter><RadialLegend className="mt-3 flex-col items-start gap-1.5" formatValue={(value) => apiCount(String(value))} /></RadialChart></div> : <p className="py-16 text-center text-sm text-muted-foreground">{report.sourceBreakdown.available ? t("noSourceData") : t("sourceBreakdownUnavailable")}</p>}
    </article>;
  })}</div>;
}

const platformColorName: Record<"META" | "GOOGLE" | "TIKTOK" | "SNAPCHAT", AdPlatformName> = { META: "Meta", GOOGLE: "Google", TIKTOK: "TikTok", SNAPCHAT: "Snapchat" };
