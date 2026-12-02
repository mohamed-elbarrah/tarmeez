import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Gauge } from "@/components/charts/gauge";
import { Badge } from "@/components/ui/badge";
import { direction, type Locale } from "@/i18n/locale";
import type { AdsAnalyticsView } from "./ads-analytics-view";
import { apiCompactMoney, apiMoney, apiNumber, apiRatio } from "./analytics-format";
import { platformPalette } from "./platform-palette";

const scaleMax = 5;

const platformName: Record<string, "META" | "GOOGLE" | "TIKTOK" | "SNAPCHAT"> = {
  META: "META",
  GOOGLE: "GOOGLE",
  TIKTOK: "TIKTOK",
  SNAPCHAT: "SNAPCHAT",
};

const platformColor: Record<string, keyof typeof platformPalette> = {
  META: "Meta",
  GOOGLE: "Google",
  TIKTOK: "TikTok",
  SNAPCHAT: "Snapchat",
};

export function PlatformRoasPanel({ report, children }: { report: AdsAnalyticsView; children: ReactNode }) {
  const t = useTranslations("Ads.roas");
  const tAds = useTranslations("Ads");
  const locale = useLocale() as Locale;
  const dir = direction(locale);

  return (
    <section dir={dir} aria-labelledby="ads-platforms" className="min-w-0 rounded-xl border bg-card p-4 sm:p-6">
      <h2 id="ads-platforms" className="text-lg font-semibold">{t("title")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{t("eyebrow")}</p>
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {report.platforms.map(({ platform, dataSource, totals, providerRoas, reportedValueRoas }) => {
          const color = platformPalette[platformColor[platform]];
          const ratio = apiNumber(providerRoas);
          const revenue = apiMoney(totals.reportedPurchaseValue.amount, totals.reportedPurchaseValue.currency);
          const spend = apiMoney(totals.spend.amount, totals.spend.currency);
          return (
            <li key={`${platform}:${dataSource}`} className="@container min-w-0 rounded-lg border bg-muted/20 p-2.5 sm:p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex min-h-8 items-center gap-1.5 text-sm font-medium">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                  {tAds(`platforms.${platformName[platform]}`)}
                </h3>
                <Badge variant={dataSource === "MOCK" ? "outline" : "secondary"} className="rounded-full text-[10px]">
                  {tAds(`dataSource.${dataSource}`)}
                </Badge>
              </div>
              {ratio !== null ? (
                <div className="relative mx-auto mt-1 w-full max-w-32" dir="ltr">
                  <div aria-hidden="true"><Gauge value={Math.min(ratio / scaleMax, 1) * 100} minWidth={0} startAngle={145} endAngle={395} totalNotches={28} spacing={16} notchCornerRadius={3} notchLengthPercent={75} activeFill={color} /></div>
                  <span className="pointer-events-none absolute inset-0 grid place-items-center text-base font-semibold tabular-nums">{apiRatio(providerRoas)}</span>
                </div>
              ) : <p className="grid min-h-24 place-items-center text-center text-xs text-muted-foreground">{t("unavailable")}</p>}
              <dl className="grid gap-y-2 border-t pt-2 text-center text-xs @min-[10rem]:grid-cols-2 @min-[10rem]:divide-x">
                <div><dt className="text-muted-foreground">{t("providerRoas")}</dt><dd dir="ltr" className="mt-0.5 font-medium tabular-nums">{apiRatio(providerRoas)}</dd></div>
                <div><dt className="text-muted-foreground">{t("reportedValueRoas")}</dt><dd dir="ltr" className="mt-0.5 font-medium tabular-nums">{apiRatio(reportedValueRoas)}</dd></div>
              </dl>
              <dl className="mt-2 grid gap-y-1 border-t pt-2 text-center text-xs @min-[10rem]:grid-cols-2 @min-[10rem]:divide-x">
                <div><dt className="text-muted-foreground">{t("adRevenue")}</dt><dd dir="ltr" className="mt-0.5 whitespace-nowrap font-medium tabular-nums">{apiCompactMoney(totals.reportedPurchaseValue.amount, totals.reportedPurchaseValue.currency)}</dd></div>
                <div><dt className="text-muted-foreground">{t("roasSpend")}</dt><dd dir="ltr" className="mt-0.5 whitespace-nowrap font-medium tabular-nums">{apiCompactMoney(totals.spend.amount, totals.spend.currency)}</dd></div>
              </dl>
              <p className="mt-2 text-xs text-muted-foreground">{t("roasRevenueDetail", { revenue, spend })}</p>
            </li>
          );
        })}
      </ul>
      {report.platforms.length === 0 && <p className="mt-4 text-sm text-muted-foreground">{t("noPlatformData")}</p>}
      <p className="mt-3 text-xs text-muted-foreground">{t("scale", { max: scaleMax })}</p>
      <details className="mt-3 border-t pt-3">
        <summary className="w-fit cursor-pointer text-xs font-medium text-muted-foreground">{t("details")}</summary>
        {children}
      </details>
    </section>
  );
}
