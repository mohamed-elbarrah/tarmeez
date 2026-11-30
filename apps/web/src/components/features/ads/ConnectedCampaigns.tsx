"use client";

import { Link } from "@/i18n/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { useGetAdAccountsQuery, useGetAdCampaignsQuery, useSyncAdAccountMutation } from "@/services/adsApi";
import { dateLocale, numericLocale, type Locale } from "@/i18n/locale";
import { useLocalizedApiError } from "@/i18n/use-localized-api-error";
import { count } from "./overview-format";

export function ConnectedCampaigns({ accountId }: { accountId: string }) {
  const t = useTranslations("AdsCampaigns.connected");
  const locale = useLocale() as Locale;
  const localizeError = useLocalizedApiError();
  const [page, setPage] = useState(1);
  const accounts = useGetAdAccountsQuery();
  const account = accounts.data?.find((item) => item.id === accountId);
  const campaigns = useGetAdCampaignsQuery({ accountId, page, perPage: 25 }, { skip: account?.status !== "CONNECTED" });
  const [sync, syncState] = useSyncAdAccountMutation();
  const rows = campaigns.currentData?.data ?? [];
  const hasNext = page < (campaigns.currentData?.meta.totalPages ?? 0);

  const columns = [t("columns.campaign"), t("columns.status"), t("columns.date"), t("columns.spend"), t("columns.impressions"), t("columns.clicks")];
  return <div dir={locale === "ar" ? "rtl" : "ltr"} className="space-y-5">
    <Link href="/ads" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"><span aria-hidden="true">←</span>{t("back")}</Link>
    <PageHeader eyebrow={t("eyebrow")} title={account?.name ?? t("title")} description={t("description")}
      action={account?.status === "CONNECTED" ? <Button variant="outline" disabled={syncState.isLoading} onClick={() => void sync(accountId)}>{syncState.isLoading ? t("queueing") : t("refresh")}</Button> : undefined} />
    {syncState.isSuccess && <p role="status" className="text-sm text-muted-foreground">{t("queued")}</p>}
    {syncState.error && <p role="alert" className="text-sm text-destructive">{localizeError(syncState.error)}</p>}
    {accounts.isLoading || campaigns.isFetching ? <QuerySkeleton rows={5} />
      : accounts.isError ? <QueryError title={t("loadingAccounts")} onRetry={() => void accounts.refetch()} />
      : account?.status !== "CONNECTED" ? <EmptyState title={t("notConnectedTitle")} description={t("notConnectedDescription")} action={<Button asChild variant="outline"><Link href="/connections">{t("openConnections")}</Link></Button>} />
      : campaigns.isError ? <QueryError title={t("loadingCampaigns")} onRetry={() => void campaigns.refetch()} />
      : !rows.length ? <EmptyState title={t("emptyTitle")} description={page === 1 ? t("firstImport") : t("previousPageHint")} />
      : <div className="overflow-x-auto rounded-xl border bg-card"><table dir={locale === "ar" ? "rtl" : "ltr"} className="w-full text-start text-sm tabular-nums">
        <thead className="bg-muted/40"><tr>{columns.map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{heading}</th>)}</tr></thead>
        <tbody>{rows.map((campaign) => {
          const metric = campaign.dailyMetrics[0];
          return <tr key={campaign.id} className="border-t">
            <th scope="row" className="min-w-40 px-4 py-3 font-medium"><Link href={`/ads/campaigns/${campaign.id}`} className="text-primary hover:underline">{campaign.name}</Link></th>
            <td className="px-4 py-3"><StatusBadge status={campaign.effectiveStatus ?? campaign.configuredStatus ?? "UNKNOWN"} /></td>
            <td className="whitespace-nowrap px-4 py-3" dir="auto">{metric?.reportDate ? formatReportDate(metric.reportDate, locale) : "—"}</td>
            <td className="whitespace-nowrap px-4 py-3" dir="ltr">{metric?.spend == null ? "—" : formatSpend(metric.spend, metric.currency ?? account.currency)}</td>
            <td dir="ltr" className="px-4 py-3">{formatCount(metric?.impressions)}</td><td dir="ltr" className="px-4 py-3">{formatCount(metric?.clicks)}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    {(page > 1 || hasNext) && <nav aria-label={t("pages")} className="flex items-center gap-3 text-sm"><Button variant="outline" size="sm" disabled={page === 1 || campaigns.isFetching} onClick={() => setPage(page - 1)}>{t("previous")}</Button><span dir="ltr">{t("page", { page })}</span><Button variant="outline" size="sm" disabled={!hasNext || campaigns.isFetching} onClick={() => setPage(page + 1)}>{t("next")}</Button></nav>}
  </div>;
}

function formatReportDate(value: string, locale: Locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: "medium", timeZone: "Asia/Riyadh" }).format(date);
}

function formatSpend(value: string, currency?: string | null) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  try {
    return new Intl.NumberFormat(numericLocale, { style: currency ? "currency" : "decimal", currency: currency || undefined, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `${amount.toLocaleString(numericLocale)}${currency ? ` ${currency}` : ""}`;
  }
}

function formatCount(value: string | null | undefined) {
  if (value == null || value === "") return "—";
  const amount = Number(value);
  return Number.isFinite(amount) ? count(amount) : <bdi dir="ltr">{value}</bdi>;
}
