import { AlertCircle, RefreshCw, X } from "lucide-react";
import { useLocale, useTimeZone, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { dateLocale } from "@/i18n/locale";
import { useLocalizedApiError } from "@/i18n/use-localized-api-error";
import type { ConnectionStatus, SyncStatus } from "@/types/merchant.types";

export function ConnectionSkeleton({ rows }: { rows: number }) {
  const t = useTranslations("Connections.common");
  return <div role="status" aria-label={t("loading")} className="space-y-3">
    {Array.from({ length: rows }, (_, index) => <Skeleton key={index} className="h-14 w-full rounded-lg" />)}
  </div>;
}

export function ConnectionQueryError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const t = useTranslations("Connections.common");
  return <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
    <div className="flex gap-3"><AlertCircle className="mt-0.5 size-5 shrink-0 text-destructive" /><div><p className="text-sm font-medium">{title}</p><p className="mt-1 text-sm text-muted-foreground">{t("queryErrorDescription")}</p></div></div>
    <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw className="size-3.5" />{t("retry")}</Button>
  </div>;
}

export function ConnectionApiError({ error, className, showIcon }: { error: unknown; className: string; showIcon?: boolean }) {
  const localizeError = useLocalizedApiError();
  return <p role="alert" className={className}>{showIcon && <AlertCircle className="mt-0.5 size-4 shrink-0" />}{localizeError(error)}</p>;
}

export function ConnectionDialogClose() {
  const t = useTranslations("Connections.common");
  return <DialogClose asChild>
    <Button variant="ghost" size="icon-sm" className="absolute end-2 top-2" aria-label={t("close")}><X /></Button>
  </DialogClose>;
}

export function ConnectionStatusBadge({ status }: { status: ConnectionStatus | SyncStatus }) {
  const t = useTranslations("Connections.status");
  const positive = status === "CONNECTED" || status === "SUCCEEDED";
  const negative = status === "FAILED" || status === "REAUTH_REQUIRED";
  const variant = positive ? "secondary" : negative ? "destructive" : "outline";
  const dot = positive ? "bg-emerald-500" : negative ? "bg-destructive" : status === "RUNNING" || status === "QUEUED" ? "bg-amber-500" : "bg-muted-foreground";
  return <Badge variant={variant} className="gap-1.5 rounded-full border-transparent px-2.5 py-1 font-medium"><span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />{t(status)}</Badge>;
}

export function useConnectionDate(withTime = false) {
  const locale = useLocale();
  const timeZone = useTimeZone() ?? "Asia/Riyadh";
  const formatter = new Intl.DateTimeFormat(dateLocale(locale), {
    dateStyle: "medium",
    timeStyle: withTime ? "short" : undefined,
    timeZone,
  });
  return (value: string) => formatter.format(new Date(value));
}
