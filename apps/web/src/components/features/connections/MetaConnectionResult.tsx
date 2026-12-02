"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, Megaphone, XCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { numericLocale } from "@/i18n/locale";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useCompleteMetaConnectionMutation, useGetMetaIntentQuery } from "@/services/adsApi";
import { safeUuidRouteSegment } from "@/lib/safe-route-segment";
import { ConnectionApiError, ConnectionQueryError, ConnectionSkeleton } from "./ConnectionUi";

const formatCount = new Intl.NumberFormat(numericLocale);

export function MetaConnectionResult() {
  const t = useTranslations("Connections");
  const router = useRouter();
  const params = useSearchParams();
  const intentId = safeUuidRouteSegment(params.get("intentId") ?? "") ?? "";
  const callbackFailure = failureState(params.get("status")?.toUpperCase());
  const intent = useGetMetaIntentQuery(intentId, { skip: !intentId || !!callbackFailure, refetchOnMountOrArgChange: true });
  const [complete, completeState] = useCompleteMetaConnectionMutation();
  const [selectedOverride, setSelectedOverride] = useState<string[] | null>(null);

  const goBack = () => router.replace("/connections");
  const backLabel = t("common.back");

  if (!intentId) return <ResultShell icon={<AlertCircle />} title={t("metaResult.missing.title")} description={t("metaResult.missing.description")} action={goBack} actionLabel={backLabel} />;
  const failure = callbackFailure ?? failureState(intent.currentData?.status);
  if (failure) return <ResultShell icon={failure === "expired" ? <Clock3 /> : failure === "cancelled" ? <XCircle /> : <AlertCircle />} title={t(`metaResult.${failure}.title`)} description={t(`metaResult.${failure}.description`)} action={goBack} actionLabel={backLabel} />;
  if ((completeState.isSuccess && completeState.originalArgs?.intentId === intentId) || intent.currentData?.status === "COMPLETED") return <ResultShell icon={<CheckCircle2 />} title={t("metaResult.completed.title")} description={t("metaResult.completed.description")} action={goBack} actionLabel={backLabel} success />;
  if (intent.isError) return <main className="mx-auto max-w-xl px-6 py-16"><ConnectionQueryError title={t("metaResult.verifyError")} onRetry={() => void intent.refetch()} /><Button variant="ghost" className="mt-4" onClick={goBack}>{backLabel}</Button></main>;
  if (intent.isLoading || !intent.currentData) return <main className="mx-auto max-w-xl px-6 py-16"><ConnectionSkeleton rows={3} /></main>;
  if (intent.currentData.status !== "AUTHORIZED") return <ResultShell icon={<Clock3 />} title={t("metaResult.waiting.title")} description={t("metaResult.waiting.description")} action={goBack} actionLabel={backLabel} />;

  const accounts = intent.currentData.accounts;
  const accountIds = accounts.map((account) => account.id);
  const selected = selectedOverride ?? accountIds;
  const allSelected = accounts.length > 0 && selected.length === accounts.length;

  async function submit() {
    try { await complete({ intentId, accountIds: selected }).unwrap(); }
    catch { /* Error is displayed below the selector. */ }
  }

  return <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
    <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Megaphone className="size-6" /></div>
      <h1 className="mt-5 text-xl font-semibold">{t("metaResult.chooseTitle")}</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("metaResult.chooseDescription")}</p>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <p className="text-sm font-medium">{t.rich("metaResult.available", { count: formatCount.format(accounts.length), number: (chunks) => <bdi dir="ltr" className="text-muted-foreground">{chunks}</bdi> })}</p>
        <Button variant="ghost" size="sm" onClick={() => setSelectedOverride(allSelected ? [] : accountIds)}>{t(allSelected ? "metaResult.clearAll" : "metaResult.selectAll")}</Button>
      </div>
      <div className="mt-3 space-y-2">
        {accounts.map((account) => <label key={account.id} className="flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/40">
          <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={selected.includes(account.id)} onChange={() => setSelectedOverride(selected.includes(account.id) ? selected.filter((id) => id !== account.id) : [...selected, account.id])} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium"><bdi>{account.name ?? t("metaResult.unnamed")}</bdi></span>
            <span className="mt-1 block text-xs text-muted-foreground"><bdi>{account.currency ?? t("metaResult.currencyUnavailable")}</bdi> · <bdi dir="ltr">{account.id}</bdi></span>
          </span>
        </label>)}
      </div>
      {completeState.error && <ConnectionApiError error={completeState.error} showIcon className="mt-4 flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" />}
      <div className="mt-7 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" className="min-h-11 rounded-lg" onClick={goBack}>{t("common.cancel")}</Button>
        <Button className="min-h-11 rounded-lg" disabled={!selected.length || completeState.isLoading} onClick={() => void submit()}>
          {completeState.isLoading ? t("metaResult.connecting") : t.rich("metaResult.connectCount", { count: selected.length, formattedCount: formatCount.format(selected.length), number: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}
        </Button>
      </div>
    </section>
  </main>;
}

function failureState(status: string | undefined) {
  if (status === "FAILED") return "failed";
  if (status === "EXPIRED") return "expired";
  if (status === "CANCELLED") return "cancelled";
}

function ResultShell({ icon, title, description, action, actionLabel, success = false }: { icon: React.ReactNode; title: string; description: string; action: () => void; actionLabel: string; success?: boolean }) {
  return <main className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center px-6"><section className="w-full rounded-2xl border bg-card p-8 text-center shadow-sm"><span className={`mx-auto grid size-12 place-items-center rounded-full ${success ? "bg-emerald-500/10 text-emerald-600" : "bg-primary/10 text-primary"}`}>{icon}</span><h1 className="mt-5 text-lg font-semibold">{title}</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p><Button className="mt-6 min-h-11 rounded-lg" onClick={action}>{actionLabel}</Button></section></main>;
}
