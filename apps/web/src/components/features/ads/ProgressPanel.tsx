"use client";

import AreaChart, { Area } from "@/components/charts/area-chart";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { TooltipContent } from "@/components/charts/tooltip/tooltip-content";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { useLocale, useTranslations } from "next-intl";
import { direction, type Locale } from "@/i18n/locale";
import type { AdsAnalyticsView } from "./ads-analytics-view";
import { apiCompactMoney, apiMoney } from "./analytics-format";
import { shortDate } from "./overview-format";
import { platformPalette } from "./platform-palette";

export function ProgressPanel({
  report,
}: {
  report: AdsAnalyticsView;
}) {
  const t = useTranslations("Ads.progress");
  const tAds = useTranslations("Ads");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const currency = report.currency.code;
  const labels = report.dailySpend.map(({ date }) => shortDate(date, locale));
  const chartPlatforms = report.platforms.filter(({ totals }) => totals.spend.amount !== null);
  const paintOrder = { SNAPCHAT: 0, META: 1, TIKTOK: 2, GOOGLE: 3 } as const;
  const chartSeries = [...chartPlatforms].sort((a, b) => paintOrder[a.platform] - paintOrder[b.platform]);
  const data = report.dailySpend.map(({ date }) => ({
    date: new Date(`${date}T12:00:00Z`),
    ...Object.fromEntries(chartPlatforms.map(({ platform }) => {
      const daily = report.dailySpend.find((row) => row.date === date)?.platforms?.find((row) => row.platform === platform && row.dataSource === report.platforms.find((item) => item.platform === platform)?.dataSource);
      return [platform, daily?.totals.spend.amount === null || daily?.totals.spend.amount === undefined ? null : Number(daily.totals.spend.amount)];
    })),
  }));
  const hasSpend = chartPlatforms.length > 0 || report.dailySpend.some(({ amount }) => amount !== null);

  return (
    <section dir={dir} aria-labelledby="ads-progress" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
      <h2 id="ads-progress" className="mt-1.5 text-lg font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("description", { currency })}</p>
      {hasSpend ? <>
        <div dir="ltr" aria-hidden="true" className="mt-5 font-sans">
          <AreaChart data={data} aspectRatio="2.8 / 1" className="min-h-48 sm:min-h-52" margin={{ top: 12, right: 20, bottom: 32, left: 48 }}>
            <Grid horizontal numTicksRows={7} strokeDasharray="4,4" />
            {chartSeries.map(({ platform }) => <Area key={platform} dataKey={platform} yAxisId="left" stroke={platformPalette[platform === "META" ? "Meta" : platform === "GOOGLE" ? "Google" : platform === "TIKTOK" ? "TikTok" : "Snapchat"]} fill={platformPalette[platform === "META" ? "Meta" : platform === "GOOGLE" ? "Google" : platform === "TIKTOK" ? "TikTok" : "Snapchat"]} fillOpacity={0.28} gradientToOpacity={0} strokeWidth={2.25} />)}
            <YAxis yAxisId="left" orientation="left" numTicks={7} formatValue={(value) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(Number(value))} />
            <XAxis labels={labels} numTicks={{ base: 3, sm: 5, lg: 6 }} />
            <ChartTooltip dateLabels={labels} content={({ index }) => <TooltipContent title={labels[index]} rows={chartPlatforms.map(({ platform }) => {
              const color = platformPalette[platform === "META" ? "Meta" : platform === "GOOGLE" ? "Google" : platform === "TIKTOK" ? "TikTok" : "Snapchat"];
              const daily = report.dailySpend[index]?.platforms?.find((row) => row.platform === platform);
              return { color, label: tAds(`platforms.${platform}`), value: apiMoney(daily?.totals.spend.amount ?? null, currency) };
            })} />} />
          </AreaChart>
        </div>
        <ul aria-label={t("platformSpendTotals")} className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs">{chartPlatforms.map(({ platform, totals }) => { const name = platform === "META" ? "Meta" : platform === "GOOGLE" ? "Google" : platform === "TIKTOK" ? "TikTok" : "Snapchat"; return <li key={platform} className="flex items-center gap-1.5"><span className="inline-block size-2 shrink-0 rounded-full" style={{ backgroundColor: platformPalette[name] }} /><span className="font-medium">{tAds(`platforms.${platform}`)}</span><span className="whitespace-nowrap tabular-nums text-muted-foreground">{apiCompactMoney(totals.spend.amount, currency)}</span></li>; })}</ul>
        <p className="mt-3 text-xs text-muted-foreground">{t("chartSource", { source: tAds(`dataSource.${report.totals.dataSource}`) })}</p>
        <details className="mt-4 border-t pt-3 text-xs">
          <summary className="w-fit cursor-pointer font-medium text-muted-foreground">{t("dailyFigures")}</summary>
          <div className="mt-2 max-h-56 overflow-auto">
            <table dir={dir} className="w-full whitespace-nowrap text-start tabular-nums">
              <thead><tr><th scope="col" className="py-2 pe-3">{t("date")}</th><th scope="col" className="px-2 text-end">{t("headlineSpend")}</th></tr></thead>
              <tbody>{report.dailySpend.map(({ date, amount }) => <tr key={date} className="border-t"><th scope="row" className="py-2 pe-3 text-start font-normal">{shortDate(date, locale)}</th><td dir="ltr" className="px-2 text-end">{apiMoney(amount?.toString() ?? null, currency)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </> : <p className="mt-5 text-sm text-muted-foreground">{t("noComparableCurrency")}</p>}
    </section>
  );
}
