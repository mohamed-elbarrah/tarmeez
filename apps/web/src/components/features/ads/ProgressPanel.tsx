"use client";

import AreaChart, { Area } from "@/components/charts/area-chart";
import { Grid } from "@/components/charts/grid";
import { ChartTooltip } from "@/components/charts/tooltip/chart-tooltip";
import { TooltipContent } from "@/components/charts/tooltip/tooltip-content";
import { XAxis } from "@/components/charts/x-axis";
import { YAxis } from "@/components/charts/y-axis";
import { useLocale, useTranslations } from "next-intl";
import { direction, type Locale } from "@/i18n/locale";
import { compactCount, compactMoney, money, shortDate } from "./overview-format";
import { platformPalette } from "./platform-palette";
import type { Overview, Platform } from "./overview-report";

// Platform logo accents, with contrast-adjusted shades where needed.
const spendTickCount = 7;
// SVG paints later series on top of earlier ones.
const paintOrder: Record<Platform, number> = { Snapchat: 0, Meta: 1, TikTok: 2, Google: 3 };

export function ProgressPanel({ report }: { report: Overview }) {
  const t = useTranslations("Ads.progress");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const currency = report.totals.currency;
  const series = report.platforms.filter(({ totals }) => currency && totals.currency === currency && totals.spendMinor != null);
  const chartSeries = [...series].sort((a, b) => paintOrder[a.platform] - paintOrder[b.platform]);
  const labels = report.days.map(({ date }) => shortDate(date, locale));
  const digits = currency ? new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2 : 2;
  const data = report.days.map(({ date }, index) => ({
    date: new Date(`${date}T12:00:00Z`),
    ...Object.fromEntries(series.map(({ platform, spendByDay }) => [platform, spendByDay[index].spendMinor! / 10 ** digits])),
  }));

  return (
    <section dir={dir} aria-labelledby="ads-progress" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">{t("eyebrow")}</p>
      <h2 id="ads-progress" className="mt-1.5 text-lg font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("description", { currency: currency ?? "—" })}</p>
      {series.length > 0 ? <>
        <div dir="ltr" aria-hidden="true" className="mt-5 font-sans [&_path[stroke='oklch(0.828_0.189_84.429)']]:drop-shadow-[0_0_1px_#705900]">
          <AreaChart data={data} aspectRatio="2.8 / 1" className="min-h-48 sm:min-h-52" margin={{ top: 12, right: 20, bottom: 32, left: 40 }}>
            <Grid horizontal numTicksRows={spendTickCount} strokeDasharray="4,4" />
            {chartSeries.map(({ platform }) => (
              <Area key={platform} dataKey={platform} yAxisId="left" stroke={platformPalette[platform]} fill={platformPalette[platform]} fillOpacity={0.28} gradientToOpacity={0} strokeWidth={2.25} />
            ))}
            <YAxis yAxisId="left" orientation="left" numTicks={spendTickCount} formatValue={compactCount} />
            <XAxis labels={labels} numTicks={{ base: 3, sm: 5, lg: 6 }} />
            <ChartTooltip dateLabels={labels} content={({ index }) => <TooltipContent title={labels[index]} rows={series.map(({ platform, spendByDay }) => ({
               color: platformPalette[platform], label: platform, value: money(spendByDay[index]?.spendMinor ?? null, currency),
            }))} />} />
          </AreaChart>
        </div>
        <ul aria-label={t("platformSpendTotals")} className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
          {series.map(({ platform, totals }) => <li key={platform} className="flex items-center gap-1.5">
             <span className={`inline-block size-2 shrink-0 rounded-full${platform === "Snapchat" ? " ring-1 ring-inset ring-yellow-700/70" : ""}`} style={{ backgroundColor: platformPalette[platform] }} />
            <span className="font-medium">{platform}</span><span className="whitespace-nowrap tabular-nums text-muted-foreground" title={money(totals.spendMinor, currency)}>{compactMoney(totals.spendMinor, currency)}</span>
          </li>)}
        </ul>
        {series.length < report.platforms.length && <p className="mt-2 text-xs text-muted-foreground">{t("incomplete")}</p>}
        <details className="mt-4 border-t pt-3 text-xs">
          <summary className="w-fit cursor-pointer font-medium text-muted-foreground">{t("dailyFigures")}</summary>
          <div className="mt-2 max-h-56 overflow-auto">
            <table dir={dir} className="w-full whitespace-nowrap text-start tabular-nums">
              <thead><tr><th scope="col" className="py-2 pe-3">{t("date")}</th>{series.map(({ platform }) => <th key={platform} scope="col" className="px-2 text-end">{platform}</th>)}</tr></thead>
              <tbody>{report.days.map(({ date }, index) => <tr key={date} className="border-t"><th scope="row" className="py-2 pe-3 text-start font-normal">{shortDate(date, locale)}</th>{series.map(({ platform, spendByDay }) => <td key={platform} className="px-2 text-end">{money(spendByDay[index].spendMinor, currency)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </details>
      </> : <p className="mt-5 text-sm text-muted-foreground">{t("noComparableCurrency")}</p>}
    </section>
  );
}
