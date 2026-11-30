"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PlatformRoasPanel } from "./PlatformRoasPanel";
import { ProgressPanel } from "./ProgressPanel";
import { ReportedResultsPanel } from "./ReportedResultsPanel";
import { count, money, shortDate, signed } from "./overview-format";
import { demoReport } from "./overview-fixture";
import { buildOverview, campaignResult, goals, platforms, type Scope } from "./overview-report";
import { direction, type Locale } from "@/i18n/locale";

const defaultScope: Scope = { days: 30, platform: "all", accountId: "all", goal: "all" };

export function AdsPage() {
  const t = useTranslations("Ads");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const [scope, setScope] = useState(defaultScope);
  const [sort, setSort] = useState<"spend" | "name">("spend");
  const report = useMemo(() => buildOverview(demoReport, scope), [scope]);
  const { totals, period, ctr } = report;
  const accounts = demoReport.accounts.filter((account) => scope.platform === "all" || scope.platform === account.platform);
  const activeAccount = accounts.find((account) => account.id === scope.accountId);
  const scopeLabel = activeAccount ? `${activeAccount.platform} · ${activeAccount.name}` : scope.platform === "all" ? t("overview.allPlatforms") : scope.platform;
  const comparableSpend = totals.currency != null;
  const campaigns = [...report.campaigns].sort((a, b) => {
    if (comparableSpend && sort === "spend") {
      const difference = (b.totals.spendMinor ?? -1) - (a.totals.spendMinor ?? -1);
      if (difference) return difference;
    }
    return a.campaign.name.localeCompare(b.campaign.name);
  });
  const campaignCountLabel = locale === "ar"
    ? t("overview.campaignCount", { count: count(report.campaigns.length) })
    : t(report.campaigns.length === 1 ? "overview.campaignOne" : "overview.campaignMany", { count: count(report.campaigns.length) });
  const choosePlatform = (platform: Scope["platform"]) => setScope((current) => ({ ...current, platform, accountId: "all" }));

  return (
    <div dir={dir} className="min-w-0 space-y-6 pb-10 sm:space-y-8">
      <header>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold uppercase tracking-widest text-primary">{t("overview.eyebrow")}</span>
          <span className="rounded-full border px-2 py-0.5 font-medium text-muted-foreground">{t("overview.demo")}</span>
        </div>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{t("overview.title")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("overview.description")}</p>
      </header>

      <section aria-label={t("overview.filters")} className="space-y-3 border-y py-4">
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          <Filter label={t("overview.period")} value={String(scope.days)} onChange={(value) => setScope((current) => ({ ...current, days: value === "7" ? 7 : 30 }))}>
            <option value="7">{t("overview.last7")}</option><option value="30">{t("overview.last30")}</option>
          </Filter>
          <Filter label={t("overview.platform")} value={scope.platform} onChange={(value) => choosePlatform(value as Scope["platform"])}>
            <option value="all">{t("overview.allPlatforms")}</option>{platforms.map((platform) => <option key={platform}>{platform}</option>)}
          </Filter>
          <Filter label={t("overview.account")} value={scope.accountId} onChange={(accountId) => setScope((current) => ({ ...current, accountId }))}>
            <option value="all">{t("overview.allAccounts")}</option>{accounts.map(({ id, platform, name }) => <option key={id} value={id}>{platform} · {name}</option>)}
          </Filter>
          <Filter label={t("overview.goal")} value={scope.goal} onChange={(value) => setScope((current) => ({ ...current, goal: value as Scope["goal"] }))}>
            <option value="all">{t("overview.allGoals")}</option>{goals.map((goal) => <option key={goal}>{t(`goals.${goal}`)}</option>)}
          </Filter>
          <button type="button" className="min-h-10 px-2 text-xs font-medium text-primary hover:underline disabled:hidden" disabled={scope.days === 30 && scope.platform === "all" && scope.accountId === "all" && scope.goal === "all"} onClick={() => setScope(defaultScope)}>{t("overview.resetFilters")}</button>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">{t("overview.scope", { from: shortDate(period.from, locale), to: shortDate(period.to, locale), year: period.to.slice(0, 4), platform: scopeLabel, goal: scope.goal === "all" ? t("overview.allGoals") : t(`goals.${scope.goal}`), campaignCount: campaignCountLabel })}</p>
      </section>

      {!report.campaigns.length ? <section className="rounded-xl border bg-card p-6"><h2 className="font-semibold">{t("overview.emptyTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("overview.emptyDescription")}</p></section> : <>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4" aria-label={t("summary.label")}>
          <Summary label={t("summary.spend")} value={money(totals.spendMinor, totals.currency)} note={totals.spendMinor == null ? t("summary.noComparableTotal") : t("summary.selectedPeriod")} />
          <Summary label={t("summary.impressions")} value={count(totals.impressions)} note={t("summary.reportedEvents")} />
          <Summary label={totals.clicks == null ? t("summary.platforms") : clickBasisLabel(totals.clickBasis, t)} value={count(totals.clicks ?? report.platforms.length)} note={totals.clicks == null ? t("summary.inSelection") : t("summary.reportedEvents")} />
          {ctr != null ? <Summary label={t("summary.ctr")} value={`${ctr.toFixed(2)}%`} note={t("summary.accountLevelCtr")} />
            : <Summary label={t("summary.campaigns")} value={count(report.campaigns.length)} note={t("summary.inSelection")} />}
        </dl>

        <div className="grid items-start gap-4 [color-scheme:light] dark:[color-scheme:dark] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ProgressPanel report={report} />
          <PlatformRoasPanel report={report}>
          <div className="mt-3 overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-start text-sm tabular-nums" aria-labelledby="ads-platforms">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><Head>{t("platformTable.platform")}</Head><Head numeric>{t("platformTable.campaigns")}</Head><Head numeric>{t("platformTable.spend")}</Head><Head numeric>{t("platformTable.impressions")}</Head><Head numeric>{t("platformTable.traffic")}</Head>{scope.goal === "Sales" && <Head numeric>{t("platformTable.purchases")}</Head>}</tr></thead>
              <tbody>{report.platforms.map(({ platform, campaignCount, totals }) => <tr key={platform} className="border-t">
                  <th scope="row" className="px-4 py-3 font-medium">{scope.platform === "all" && scope.accountId === "all" ? <button type="button" onClick={() => choosePlatform(platform)} className="text-primary hover:underline" aria-label={t("platformTable.filterPlatform", { platform })}>{platform}</button> : platform}</th>
                <Cell><bdi dir="ltr">{count(campaignCount)}</bdi></Cell><Cell><bdi dir="ltr">{money(totals.spendMinor, totals.currency)}</bdi></Cell><Cell><bdi dir="ltr">{count(totals.impressions)}</bdi></Cell><Cell>{totals.clicks == null ? "—" : <><bdi dir="ltr">{count(totals.clicks)}</bdi> {clickBasisLabel(totals.clickBasis, t)}</>}</Cell>{scope.goal === "Sales" && <Cell><bdi dir="ltr">{count(totals.reportedPurchases)}</bdi></Cell>}
              </tr>)}</tbody>
            </table>
          </div>
          </PlatformRoasPanel>
        </div>
        <ReportedResultsPanel report={report} scope={scope} />

        <section aria-labelledby="ads-campaigns" className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 id="ads-campaigns" className="text-lg font-semibold">{t("campaignTable.title")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("campaignTable.description")}</p></div>
            {comparableSpend && <Filter label={t("campaignTable.sort")} value={sort} onChange={(value) => setSort(value === "name" ? "name" : "spend")}><option value="spend">{t("campaignTable.highestSpend")}</option><option value="name">{t("campaignTable.campaignName")}</option></Filter>}
          </div>
          <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
              <table className="w-full text-start text-sm tabular-nums" aria-labelledby="ads-campaigns">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr><Head>{t("campaignTable.campaign")}</Head><Head>{t("campaignTable.goal")}</Head><Head numeric>{t("campaignTable.spend")}</Head><Head numeric>{t("campaignTable.result")}</Head><Head numeric>{t("campaignTable.change")}</Head></tr></thead>
              <tbody>{campaigns.map((row) => {
                const result = campaignResult(row);
                return <tr key={row.campaign.id} className="border-t">
                  <th scope="row" className="min-w-40 px-4 py-3 font-medium"><bdi dir="auto">{row.campaign.name}</bdi><span dir="auto" className="mt-0.5 block text-xs font-normal text-muted-foreground">{row.account.platform} · {row.account.name}</span></th>
                  <td className="px-4 py-3 text-muted-foreground">{t(`goals.${row.campaign.goal}`)}</td>
                  <Cell>{money(row.totals.spendMinor, row.totals.currency)}</Cell>
                  <Cell>{result.value == null ? "—" : <><bdi dir="ltr">{count(result.value)}</bdi><span className="block text-xs text-muted-foreground">{localizedResultLabel(row.campaign.goal, row.account.platform, row.totals.clickBasis, result.label, t)}</span></>}</Cell>
                  <Cell>{result.value == null || result.before == null ? "—" : signed(result.value - result.before, 2)}</Cell>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{t("campaignTable.changeNote", { from: shortDate(report.previousPeriod.from, locale), to: shortDate(report.previousPeriod.to, locale) })}</p>
        </section>
      </>}
      <p className="text-xs text-muted-foreground">{t("overview.demoNote", { timeZone: activeAccount?.timeZone ?? "Asia/Riyadh" })}</p>
    </div>
  );
}

function Filter({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">{label}
    <select value={value} onChange={(event) => onChange(event.target.value)} className="min-h-10 max-w-full rounded-md border bg-card px-2.5 text-sm font-medium text-foreground">{children}</select>
  </label>;
}

function Summary({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="min-w-0 bg-card px-4 py-4 sm:px-5"><dt className="text-sm font-medium text-muted-foreground">{label}</dt><dd dir="ltr" className="mt-1 break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</dd><dd className="mt-1 text-xs text-muted-foreground">{note}</dd></div>;
}

function Head({ numeric, children }: { numeric?: boolean; children: ReactNode }) {
  return <th scope="col" className={`whitespace-nowrap px-4 py-2.5 font-medium ${numeric ? "text-end" : ""}`}>{children}</th>;
}

function Cell({ children }: { children: ReactNode }) {
  return <td dir="ltr" className="whitespace-nowrap px-4 py-3 text-end">{children}</td>;
}

function clickBasisLabel(basis: string | null, t: ReturnType<typeof useTranslations<"Ads">>) {
  if (basis === "outboundClick") return t("clickBasis.outboundClicks");
  if (basis === "destinationClick") return t("clickBasis.destinationClicks");
  if (basis === "swipe") return t("clickBasis.swipes");
  return t("clickBasis.clicks");
}

function localizedResultLabel(goal: Scope["goal"], platform: Scope["platform"], basis: string | null, label: string, t: ReturnType<typeof useTranslations<"Ads">>) {
  if (label === "Meta-reported purchases") return t("resultLabels.reportedPurchases");
  if (label.endsWith("lead form submissions")) return t("resultLabels.leadForms", { platform });
  if (label === "Impressions") return t("resultLabels.impressions");
  if (goal === "Traffic") {
    return t("resultLabels.clicks", { platform, clickType: clickBasisLabel(basis, t) });
  }
  return label;
}
