"use client";

import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { dateLocale, direction, numericLocale, type Locale } from "@/i18n/locale";
import { ArrowLeft, CheckCircle2, CirclePause, LoaderCircle, Play, ShieldAlert } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useGetAdCampaignQuery, useGetAdStatusActionQuery, useUpdateAdCampaignStatusMutation } from "@/services/adsApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import { useLocalizedApiError } from "@/i18n/use-localized-api-error";
import type { AdStatusActionState } from "@/types/ads.types";

interface CampaignDetailPageProps { campaignId: string }

export function CampaignDetailPage({ campaignId }: CampaignDetailPageProps) {
  const t = useTranslations("AdsCampaigns.detail");
  const locale = useLocale() as Locale;
  const dir = direction(locale);
  const localizeError = useLocalizedApiError();
  const profile = useGetMerchantProfileQuery();
  const campaign = useGetAdCampaignQuery(campaignId);
  const [update, updateState] = useUpdateAdCampaignStatusMutation();
  const [confirmStatus, setConfirmStatus] = useState<"ACTIVE" | "PAUSED" | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const action = useGetAdStatusActionQuery({ campaignId, actionId: actionId ?? "" }, { skip: !actionId, pollingInterval: actionId ? 1500 : 0 });
  const currentStatus = campaign.data?.configuredStatus ?? "UNKNOWN";
  const canManage = Boolean(profile.data?.role === "OWNER" && profile.data.user.id === campaign.data?.account.ownerUserId && campaign.data?.accountConnectionId);
  const actionTerminal = action.data && ["CONFIRMED", "REJECTED", "NOT_CONFIRMED"].includes(action.data.state);

  useEffect(() => {
    if (!actionTerminal) return;
    if (action.data?.state === "CONFIRMED") void campaign.refetch();
  }, [action.data?.state, actionTerminal, campaign]);

  if (campaign.isLoading || profile.isLoading) return <div className="space-y-6"><QuerySkeleton rows={5} /></div>;
  if (campaign.isError || !campaign.data) return <div className="space-y-6"><QueryError title={t("loadError")} onRetry={() => void campaign.refetch()} /><Button asChild variant="ghost"><Link href="/ads"><ArrowLeft aria-hidden="true" className="me-2 size-4 rtl:rotate-180" />{t("backToAds")}</Link></Button></div>;

  const nextStatus = currentStatus === "PAUSED" ? "ACTIVE" : "PAUSED";
  async function submitStatus() {
    if (!confirmStatus || !campaign.data) return;
    try { const result = await update({ campaignId, status: confirmStatus, expectedStatus: currentStatus, idempotencyKey: crypto.randomUUID() }).unwrap(); setConfirmStatus(null); setActionId(result.actionId); }
    catch { /* Mutation error is rendered in the action panel. */ }
  }

  return <div dir={dir} className="space-y-7"><PageHeader eyebrow={t("metaAds")} title={<bdi>{campaign.data.name}</bdi>} description={<><bdi>{campaign.data.account.name}</bdi> · {campaign.data.objective ?? t("objectiveUnavailable")}</>} action={<Button asChild variant="outline" className="min-h-11 rounded-lg"><Link href={`/ads?accountId=${campaign.data.accountConnectionId}`}><ArrowLeft aria-hidden="true" className="me-2 size-4 rtl:rotate-180" />{t("backToCampaigns")}</Link></Button>} />
    <section className="grid gap-4 md:grid-cols-3"><InfoCard label={t("configuredStatus")} value={<StatusBadge status={currentStatus} />} /><InfoCard label={t("effectiveDelivery")} value={<Badge variant="outline" className="rounded-full">{campaign.data.effectiveStatus ?? t("unknown")}</Badge>} /><InfoCard label={t("account")} value={<span className="truncate text-sm font-semibold"><bdi>{campaign.data.account.name}</bdi></span>} /></section>
    <section className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><h2 className="text-sm font-semibold">{t("controls")}</h2><p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">{t("controlsDescription")}</p></div>{canManage && <Button className="min-h-11 shrink-0 rounded-lg" disabled={!!actionId || updateState.isLoading} onClick={() => setConfirmStatus(nextStatus)}>{nextStatus === "PAUSED" ? <><CirclePause aria-hidden="true" className="me-2 size-4" />{t("pause")}</> : <><Play aria-hidden="true" className="me-2 size-4" />{t("resume")}</>}</Button>}</div>{!canManage && <p className="mt-4 flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground"><ShieldAlert aria-hidden="true" className="size-4" />{t("ownerOnly")}</p>}{updateState.error && <p role="alert" className="mt-4 text-sm text-destructive">{localizeError(updateState.error)}</p>}{actionId && <ActionProgress state={action.data?.state} error={action.data?.failureCode} />}</section>
    <section className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold">{t("dailyTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("dailyDescription")}</p></div><Badge variant="outline" className="rounded-full" dir="ltr">{campaign.data.account.currency ?? t("currencyUnavailable")}</Badge></div><div className="mt-5 overflow-x-auto"><table dir={dir} className="w-full min-w-[650px] text-sm"><thead><tr className="border-b text-start text-xs text-muted-foreground"><th className="pb-3 font-medium">{t("metricColumns.date")}</th><th className="pb-3 text-end font-medium">{t("metricColumns.spend")}</th><th className="pb-3 text-end font-medium">{t("metricColumns.impressions")}</th><th className="pb-3 text-end font-medium">{t("metricColumns.clicks")}</th><th className="pb-3 text-end font-medium">{t("metricColumns.purchases")}</th></tr></thead><tbody>{campaign.data.dailyMetrics.map((metric) => <tr key={metric.id} className="border-b last:border-0"><td dir="auto" className="py-3">{formatDate(metric.reportDate, locale)}</td><td dir="ltr" className="py-3 text-end">{formatMoney(metric.spend, metric.currency ?? campaign.data?.account.currency)}</td><td dir="ltr" className="py-3 text-end">{formatCount(metric.impressions)}</td><td dir="ltr" className="py-3 text-end">{formatCount(metric.clicks)}</td><td dir="ltr" className="py-3 text-end">{formatCount(metric.reportedPurchases)}</td></tr>)}</tbody></table>{!campaign.data.dailyMetrics.length && <p className="py-10 text-center text-sm text-muted-foreground">{t("noMetrics")}</p>}</div></section>
    <AlertDialog open={!!confirmStatus} onOpenChange={(open) => !open && setConfirmStatus(null)}><AlertDialogContent dir={dir}><AlertDialogHeader><AlertDialogTitle>{confirmStatus === "PAUSED" ? t("confirmPauseTitle") : t("confirmResumeTitle")}</AlertDialogTitle><AlertDialogDescription>{confirmStatus === "PAUSED" ? t("confirmPauseDescription") : t("confirmResumeDescription")} {t("verifyDescription")}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={updateState.isLoading}>{t("cancel")}</AlertDialogCancel><AlertDialogAction asChild><Button onClick={(event) => { event.preventDefault(); void submitStatus(); }} disabled={updateState.isLoading}>{updateState.isLoading ? t("sending") : confirmStatus === "PAUSED" ? t("pause") : t("resume")}</Button></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </div>;
}

function InfoCard({ label, value }: { label: string; value: React.ReactNode }) { return <div className="rounded-2xl border bg-card p-5"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p><div className="mt-3">{value}</div></div>; }
function ActionProgress({ state, error }: { state?: AdStatusActionState; error?: string | null }) {
  const t = useTranslations("AdsCampaigns.detail.progress");
  const message = state === "CONFIRMED" ? t("confirmed") : state === "NOT_CONFIRMED" ? t("notConfirmed") : state === "REJECTED" ? t("rejected") : t("waiting");
  return <p role="status" className={`mt-4 flex items-center gap-2 rounded-lg border p-3 text-sm ${state === "CONFIRMED" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-700" : "bg-muted/30 text-muted-foreground"}`}>{state === "CONFIRMED" ? <CheckCircle2 aria-hidden="true" className="size-4" /> : <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}{message}{error ? <> (<bdi dir="ltr">{error}</bdi>)</> : ""}</p>;
}
function formatDate(value: string, locale: Locale) { return new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: "medium", timeZone: "Asia/Riyadh" }).format(new Date(value)); }
function formatCount(value: string | null | undefined) { return value ? new Intl.NumberFormat(numericLocale).format(Number(value)) : "—"; }
function formatMoney(value: string | null | undefined, currency: string | null | undefined) { if (!value) return "—"; try { return new Intl.NumberFormat(numericLocale, { style: "currency", currency: currency ?? "USD", maximumFractionDigits: 2 }).format(Number(value)); } catch { return `${value} ${currency ?? ""}`; } }
