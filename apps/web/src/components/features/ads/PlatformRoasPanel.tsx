import type { ReactNode } from "react";
import { InfoIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Gauge } from "@/components/charts/gauge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { direction, numericLocale, type Locale } from "@/i18n/locale";
import { compactMoney, money } from "./overview-format";
import type { Overview } from "./overview-report";
import { platformPalette } from "./platform-palette";

const scaleMax = 5;
const formatRoas = new Intl.NumberFormat(numericLocale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const formatCoverage = new Intl.NumberFormat(numericLocale, { style: "percent" });

export function PlatformRoasPanel({ report, children }: { report: Overview; children: ReactNode }) {
  const t = useTranslations("Ads.roas");
  const locale = useLocale() as Locale;
  const dir = direction(locale);

  return (
    <section dir={dir} aria-labelledby="ads-platforms" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <h2 id="ads-platforms" className="text-lg font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("eyebrow")}</p>
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {report.platforms.map(({ platform, totals, campaignCount, roas }) => {
          const color = platformPalette[platform];
          const partial = roas && roas.coveredSlots < campaignCount * report.days.length;
          const scopedSpend = roas && totals.currency === roas.currency ? totals.spendMinor : null;
          const revenue = roas ? money(roas.revenueMinor, roas.currency) : null;
          const spend = roas ? money(roas.spendMinor, roas.currency) : null;

          return (
            <li key={platform} className="@container min-w-0 rounded-lg border bg-muted/20 p-2.5 sm:p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-1">
                <h3 className="flex min-h-8 items-center gap-1.5 text-sm font-medium">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                  {platform}
                </h3>
                {roas && <Popover>
                  <PopoverTrigger aria-label={t("coverageLabel", { platform })} className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <InfoIcon aria-hidden="true" className="size-3.5" />
                  </PopoverTrigger>
                  <PopoverContent dir={dir} align="end" aria-label={t("coverageLabel", { platform })} className="text-xs leading-relaxed">
                    <p className="font-semibold">{t("coverageTitle")}</p>
                    <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-2 gap-y-1 tabular-nums">
                      <dt className="text-muted-foreground">{t("revenue")}</dt><dd><bdi>{revenue}</bdi></dd>
                      <dt className="text-muted-foreground">{t("spend")}</dt><dd><bdi>{spend}</bdi></dd>
                    </dl>
                    <p className="mt-1 text-muted-foreground">
                      {partial && scopedSpend != null && scopedSpend > 0
                        ? t.rich("coveragePartial", {
                            amount: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                            totalAmount: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                            percentage: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
                            platform,
                            spend: spend ?? "—",
                            total: money(scopedSpend, roas.currency),
                            percent: formatCoverage.format(roas.spendMinor / scopedSpend),
                          })
                        : partial ? t.rich("coveragePartialUnknown", { amount: (chunks) => <bdi dir="ltr">{chunks}</bdi>, spend: spend ?? "—" }) : t("coverageComplete", { platform })}
                    </p>
                  </PopoverContent>
                </Popover>}
              </div>
              {roas ? <>
                <div className="relative mx-auto mt-1 w-full max-w-32" dir="ltr">
                  <div aria-hidden="true">
                    <Gauge value={Math.min(roas.ratio / scaleMax, 1) * 100} minWidth={0}
                      startAngle={145} endAngle={395} totalNotches={28} spacing={16}
                      notchCornerRadius={3} notchLengthPercent={75} activeFill={color} />
                  </div>
                  <span className="pointer-events-none absolute inset-0 grid place-items-center text-base font-semibold tabular-nums">
                    {formatRoas.format(roas.ratio)}×
                  </span>
                </div>
                <dl className="grid gap-y-2 border-t pt-2 text-center text-xs @min-[10rem]:grid-cols-2 @min-[10rem]:divide-x">
                  <div><dt className="text-muted-foreground">{t("adRevenue")}</dt><dd dir="ltr" className="mt-0.5 font-medium whitespace-nowrap tabular-nums">{compactMoney(roas.revenueMinor, roas.currency)}</dd></div>
                  <div><dt className="text-muted-foreground">{t("roasSpend")}</dt><dd dir="ltr" className="mt-0.5 font-medium whitespace-nowrap tabular-nums">{compactMoney(roas.spendMinor, roas.currency)}</dd></div>
                </dl>
              </> : <p className="grid min-h-24 place-items-center text-center text-xs text-muted-foreground">{t("unavailable")}</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted-foreground">{t("scale", { max: scaleMax })}</p>
      <details className="mt-3 border-t pt-3">
        <summary className="w-fit cursor-pointer text-xs font-medium text-muted-foreground">{t("details")}</summary>
        {children}
      </details>
    </section>
  );
}
