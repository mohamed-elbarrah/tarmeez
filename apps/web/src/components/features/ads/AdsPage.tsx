"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { direction, type Locale } from "@/i18n/locale";
import {
  EmptyState,
  QueryError,
  QuerySkeleton,
} from "@/components/common/QueryState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AdsGoal, AdsPlatform } from "@tarmeez/types";
import { useGetAdsAnalyticsQuery } from "@/services/analyticsApi";
import {
  createAdsAnalyticsView,
  goalResultValue,
  type AdsAnalyticsView,
} from "./ads-analytics-view";
import {
  apiCount,
  apiDifference,
  apiMoney,
  apiNumber,
} from "./analytics-format";
import { PlatformRoasPanel } from "./PlatformRoasPanel";
import { ProgressPanel } from "./ProgressPanel";
import { ReportedResultsPanel } from "./ReportedResultsPanel";
import { shortDate } from "./overview-format";
import { platformPalette } from "./platform-palette";
import {
  createAdsAnalyticsQuery,
  type AdsAnalyticsFilter,
} from "@/services/ads-analytics-query";

const platforms: AdsPlatform[] = ["META", "GOOGLE", "TIKTOK", "SNAPCHAT"];
const goals: AdsGoal[] = [
  "SALES",
  "LEADS",
  "TRAFFIC",
  "AWARENESS",
  "ENGAGEMENT",
  "APP_PROMOTION",
  "UNKNOWN",
];
const platformColorName: Record<AdsPlatform, keyof typeof platformPalette> = {
  META: "Meta",
  GOOGLE: "Google",
  TIKTOK: "TikTok",
  SNAPCHAT: "Snapchat",
};

const defaultScope: AdsAnalyticsFilter = {
  days: 30,
  platform: "ALL",
  accountId: "ALL",
  goal: "ALL",
};

export function AdsPage() {
  const t = useTranslations("Ads");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const [scope, setScope] = useState(defaultScope);
  const [sort, setSort] = useState<"spend" | "name">("spend");
  const query = useMemo(() => createAdsAnalyticsQuery(scope), [scope]);
  const { data, isLoading, isFetching, isError, refetch } =
    useGetAdsAnalyticsQuery(query);
  const report = useMemo(
    () => (data ? createAdsAnalyticsView(data) : null),
    [data],
  );

  if (isLoading && !report)
    return (
      <div className="space-y-5">
        <PageHeading t={t} />
        <QuerySkeleton rows={6} />
      </div>
    );
  if (isError && !report)
    return (
      <div className="space-y-5">
        <PageHeading t={t} />
        <QueryError
          title={t("overview.loadError")}
          onRetry={() => void refetch()}
        />
      </div>
    );
  if (!report) return null;

  const accounts = report.accounts.filter(
    (account) =>
      scope.platform === "ALL" || account.platform === scope.platform,
  );
  const activeAccount = accounts.find(
    (account) => account.id === scope.accountId,
  );
  const scopePlatformLabel = activeAccount
    ? `${t(`platforms.${activeAccount.platform}`)} · ${activeAccount.name}`
    : scope.platform === "ALL"
      ? t("overview.allPlatforms")
      : t(`platforms.${scope.platform}`);
  const campaigns = [...report.campaigns].sort((a, b) => {
    if (sort === "spend") {
      const difference =
        (apiNumber(b.totals.spend.amount) ?? -1) -
        (apiNumber(a.totals.spend.amount) ?? -1);
      if (difference) return difference;
    }
    return a.name.localeCompare(b.name);
  });
  const campaignCountLabel =
    locale === "ar"
      ? t("overview.campaignCount", {
          count: apiCount(String(report.campaigns.length)),
        })
      : t(
          report.campaigns.length === 1
            ? "overview.campaignOne"
            : "overview.campaignMany",
          { count: apiCount(String(report.campaigns.length)) },
        );
  const choosePlatform = (platform: AdsAnalyticsFilter["platform"]) =>
    setScope((current) => ({ ...current, platform, accountId: "ALL" }));
  const noData =
    report.campaigns.length === 0 || report.totals.dataSource === "NONE";

  return (
    <div dir={dir} className="min-w-0 space-y-6 pb-10 sm:space-y-8">
      <PageHeading t={t} source={report.totals.dataSource} />

      {isFetching && (
        <p role="status" className="text-xs text-muted-foreground">
          {t("overview.updating")}
        </p>
      )}
      {isError && (
        <QueryError
          title={t("overview.refreshError")}
          onRetry={() => void refetch()}
        />
      )}

      <section
        aria-label={t("overview.filters")}
        className="space-y-3 border-y py-4"
      >
        <div className="flex flex-wrap items-end gap-3 sm:gap-4">
          <Filter
            label={t("overview.period")}
            value={String(scope.days)}
            onChange={(value) =>
              setScope((current) => ({
                ...current,
                days: value === "7" ? 7 : 30,
              }))
            }
          >
            <option value="7">{t("overview.last7")}</option>
            <option value="30">{t("overview.last30")}</option>
          </Filter>
          <Filter
            label={t("overview.platform")}
            value={scope.platform}
            onChange={(value) =>
              choosePlatform(value as AdsAnalyticsFilter["platform"])
            }
          >
            <option value="ALL">{t("overview.allPlatforms")}</option>
            {platforms.map((platform) => (
              <option key={platform} value={platform}>
                {t(`platforms.${platform}`)}
              </option>
            ))}
          </Filter>
          <Filter
            label={t("overview.account")}
            value={scope.accountId}
            onChange={(accountId) =>
              setScope((current) => ({ ...current, accountId }))
            }
          >
            <option value="ALL">{t("overview.allAccounts")}</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {t(`platforms.${account.platform}`)} · {account.name}
              </option>
            ))}
          </Filter>
          <Filter
            label={t("overview.goal")}
            value={scope.goal}
            onChange={(value) =>
              setScope((current) => ({
                ...current,
                goal: value as AdsAnalyticsFilter["goal"],
              }))
            }
          >
            <option value="ALL">{t("overview.allGoals")}</option>
            {goals.map((goal) => (
              <option key={goal} value={goal}>
                {t(`goals.${goal}`)}
              </option>
            ))}
          </Filter>
          <button
            type="button"
            className="min-h-10 px-2 text-xs font-medium text-primary hover:underline disabled:hidden"
            disabled={
              scope.days === 30 &&
              scope.platform === "ALL" &&
              scope.accountId === "ALL" &&
              scope.goal === "ALL"
            }
            onClick={() => setScope(defaultScope)}
          >
            {t("overview.resetFilters")}
          </button>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {t("overview.scope", {
            from: shortDate(report.period.from, locale),
            to: shortDate(report.period.to, locale),
            year: report.period.to.slice(0, 4),
            platform: scopePlatformLabel,
            goal:
              scope.goal === "ALL"
                ? t("overview.allGoals")
                : t(`goals.${scope.goal}`),
            campaignCount: campaignCountLabel,
          })}
        </p>
      </section>

      <Freshness report={report} t={t} locale={locale} />

      {noData ? (
        <EmptyState
          title={t("overview.emptyTitle")}
          description={t("overview.emptyDescription")}
          action={
            <Button asChild variant="outline">
              <Link href="/connections">{t("overview.openConnections")}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <dl
            className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border xl:grid-cols-4"
            aria-label={t("summary.label")}
          >
            <Summary
              label={t("summary.spend")}
              value={apiMoney(
                report.totals.spend.amount,
                report.totals.spend.currency,
              )}
              note={
                report.totals.spend.amount === null
                  ? t("summary.noComparableTotal")
                  : t("summary.selectedPeriod")
              }
            />
            <Summary
              label={t("summary.impressions")}
              value={apiCount(report.totals.impressions)}
              note={t("summary.reportedEvents")}
            />
            <Summary
              label={t("summary.clicks")}
              value={apiCount(report.totals.clicks)}
              note={clickDefinitionLabel(report.totals.clickDefinitions, t)}
            />
            <Summary
              label={t("summary.ctr")}
              value={
                report.totals.ctr === null
                  ? "—"
                  : `${apiNumber(report.totals.ctr)?.toFixed(2) ?? "—"}%`
              }
              note={t("summary.apiDerived")}
            />
          </dl>

          <div className="grid items-start gap-4 [color-scheme:light] dark:[color-scheme:dark] xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <ProgressPanel report={report} />
            <PlatformRoasPanel report={report}>
              <div className="mt-3 overflow-x-auto rounded-lg border bg-card">
                <table
                  className="w-full text-start text-sm tabular-nums"
                  aria-labelledby="ads-platforms"
                >
                  <thead className="bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <Head>{t("platformTable.platform")}</Head>
                      <Head>{t("platformTable.source")}</Head>
                      <Head numeric>{t("platformTable.campaigns")}</Head>
                      <Head numeric>{t("platformTable.spend")}</Head>
                      <Head numeric>{t("platformTable.impressions")}</Head>
                      <Head numeric>{t("platformTable.traffic")}</Head>
                    </tr>
                  </thead>
                  <tbody>
                    {report.platforms.map((row) => (
                      <tr
                        key={`${row.platform}:${row.dataSource}`}
                        className="border-t"
                      >
                        <th scope="row" className="px-4 py-3 font-medium">
                          <span className="flex items-center gap-2">
                            <span
                              className="size-2 rounded-full"
                              style={{
                                backgroundColor:
                                  platformPalette[
                                    platformColorName[row.platform]
                                  ],
                              }}
                            />
                            {t(`platforms.${row.platform}`)}
                          </span>
                        </th>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              row.dataSource === "MOCK"
                                ? "outline"
                                : "secondary"
                            }
                            className="rounded-full text-[10px]"
                          >
                            {t(`dataSource.${row.dataSource}`)}
                          </Badge>
                        </td>
                        <Cell>
                          {apiCount(String(row.totals.campaignCount))}
                        </Cell>
                        <Cell>
                          {apiMoney(
                            row.totals.spend.amount,
                            row.totals.spend.currency,
                          )}
                        </Cell>
                        <Cell>{apiCount(row.totals.impressions)}</Cell>
                        <Cell>{apiCount(row.totals.clicks)}</Cell>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </PlatformRoasPanel>
          </div>

          <ReportedResultsPanel report={report} />

          <section aria-labelledby="ads-campaigns" className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="ads-campaigns" className="text-lg font-semibold">
                  {t("campaignTable.title")}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("campaignTable.description")}
                </p>
              </div>
              <Filter
                label={t("campaignTable.sort")}
                value={sort}
                onChange={(value) =>
                  setSort(value === "name" ? "name" : "spend")
                }
              >
                <option value="spend">{t("campaignTable.highestSpend")}</option>
                <option value="name">{t("campaignTable.campaignName")}</option>
              </Filter>
            </div>
            <div className="mt-3 overflow-x-auto rounded-xl border bg-card">
              <table
                className="w-full text-start text-sm tabular-nums"
                aria-labelledby="ads-campaigns"
              >
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <Head>{t("campaignTable.campaign")}</Head>
                    <Head>{t("campaignTable.goal")}</Head>
                    <Head>{t("platformTable.source")}</Head>
                    <Head numeric>{t("campaignTable.spend")}</Head>
                    <Head numeric>{t("campaignTable.result")}</Head>
                    <Head numeric>{t("campaignTable.change")}</Head>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.map((campaign) => {
                    const result = goalResultValue(
                      campaign.goal,
                      campaign.totals,
                    );
                    const previous = goalResultValue(
                      campaign.goal,
                      campaign.previousTotals,
                    );
                    const change = apiDifference(result, previous);
                    return (
                      <tr
                        key={`${campaign.platform}:${campaign.accountId}:${campaign.id}`}
                        className="border-t"
                      >
                        <th
                          scope="row"
                          className="min-w-40 px-4 py-3 font-medium"
                        >
                          <bdi dir="auto">{campaign.name}</bdi>
                          <span
                            dir="auto"
                            className="mt-0.5 block text-xs font-normal text-muted-foreground"
                          >
                            {t(`platforms.${campaign.platform}`)} ·{" "}
                            {campaign.accountName}
                          </span>
                        </th>
                        <td className="px-4 py-3 text-muted-foreground">
                          {t(`goals.${campaign.goal}`)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              campaign.dataSource === "MOCK"
                                ? "outline"
                                : "secondary"
                            }
                            className="rounded-full text-[10px]"
                          >
                            {t(`dataSource.${campaign.dataSource}`)}
                          </Badge>
                        </td>
                        <Cell>
                          {apiMoney(
                            campaign.totals.spend.amount,
                            campaign.totals.spend.currency,
                          )}
                        </Cell>
                        <Cell>
                          {result === null ? (
                            <span className="text-muted-foreground">
                              {t("results.unavailableMetric")}
                            </span>
                          ) : (
                            <>
                              <bdi dir="ltr">{apiCount(result)}</bdi>
                              <span className="block text-xs text-muted-foreground">
                                {t(`results.metric.${campaign.goal}`)}
                              </span>
                            </>
                          )}
                        </Cell>
                        <Cell>{change ?? "—"}</Cell>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {t("campaignTable.changeNote", {
                from: shortDate(report.previousPeriod.from, locale),
                to: shortDate(report.previousPeriod.to, locale),
              })}
            </p>
          </section>
        </>
      )}
    </div>
  );
}

function PageHeading({
  t,
  source,
}: {
  t: ReturnType<typeof useTranslations<"Ads">>;
  source?: AdsAnalyticsView["totals"]["dataSource"];
}) {
  return (
    <header>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-semibold uppercase tracking-widest text-primary">
          {t("overview.eyebrow")}
        </span>
        {source && source !== "NONE" && (
          <Badge
            variant={source === "MOCK" ? "outline" : "secondary"}
            className="rounded-full"
          >
            {t(`dataSource.${source}`)}
          </Badge>
        )}
      </div>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
        {t("overview.title")}
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("overview.description")}
      </p>
    </header>
  );
}

function Freshness({
  report,
  t,
  locale,
}: {
  report: ReturnType<typeof createAdsAnalyticsView>;
  t: ReturnType<typeof useTranslations<"Ads">>;
  locale: Locale;
}) {
  const latestSync = report.freshness.latestSyncAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(report.freshness.latestSyncAt))
    : null;
  return (
    <div
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
      aria-live="polite"
    >
      {report.freshness.partial && (
        <span role="status" className="text-amber-700 dark:text-amber-400">
          {t("overview.partialCoverage")}
        </span>
      )}
      {report.freshness.dataThrough && (
        <span>
          {t("overview.dataThrough", {
            date: shortDate(report.freshness.dataThrough, locale),
          })}
        </span>
      )}
      {latestSync && (
        <span>{t("overview.latestSync", { date: latestSync })}</span>
      )}
      {report.freshness.missingFxCurrencies.length > 0 && (
        <span>
          {t("overview.missingFx", {
            currencies: report.freshness.missingFxCurrencies.join(", "),
          })}
        </span>
      )}
    </div>
  );
}

function Filter({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-xs font-medium text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-10 max-w-full rounded-md border bg-card px-2.5 text-sm font-medium text-foreground"
      >
        {children}
      </select>
    </label>
  );
}

function Summary({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="min-w-0 bg-card px-4 py-4 sm:px-5">
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd
        dir="ltr"
        className="mt-1 break-words text-xl font-semibold tracking-tight tabular-nums sm:text-2xl"
      >
        {value}
      </dd>
      <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>
    </div>
  );
}

function Head({
  numeric,
  children,
}: {
  numeric?: boolean;
  children: ReactNode;
}) {
  return (
    <th
      scope="col"
      className={`whitespace-nowrap px-4 py-2.5 font-medium ${numeric ? "text-end" : ""}`}
    >
      {children}
    </th>
  );
}

function Cell({ children }: { children: ReactNode }) {
  return (
    <td dir="ltr" className="whitespace-nowrap px-4 py-3 text-end">
      {children}
    </td>
  );
}

function clickDefinitionLabel(
  definitions: string[],
  t: ReturnType<typeof useTranslations<"Ads">>,
) {
  if (definitions.length !== 1) return t("clickBasis.clicks");
  if (definitions[0] === "META_OUTBOUND_CLICKS")
    return t("clickBasis.outboundClicks");
  if (definitions[0] === "META_INLINE_LINK_CLICKS")
    return t("clickBasis.inlineLinkClicks");
  if (definitions[0] === "SNAPCHAT_SWIPES") return t("clickBasis.swipes");
  return t("clickBasis.clicks");
}
