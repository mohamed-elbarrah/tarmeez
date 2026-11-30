"use client";

import { Link } from "@/i18n/navigation";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowRight, Boxes, RefreshCw, ShoppingBag, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/QueryState";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useGetConnectionsQuery, useGetSyncRunsQuery, useStartSyncMutation } from "@/services/connectionsApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import { numericLocale } from "@/i18n/locale";
import type { SyncResource, SyncRun } from "@/types/merchant.types";
import { ConnectionApiError, ConnectionQueryError, ConnectionSkeleton, ConnectionStatusBadge, useConnectionDate } from "./ConnectionUi";

const resourceLinks = [
  { resource: "PRODUCTS", href: "products", icon: Boxes },
  { resource: "ORDERS", href: "orders", icon: ShoppingBag },
  { resource: "CUSTOMERS", href: "customers", icon: Users },
] as const;
const numberFormat = new Intl.NumberFormat(numericLocale);

export function ConnectionDetailPage() {
  const t = useTranslations("Connections");
  const formatDate = useConnectionDate(true);
  const params = useParams<{ connectionId: string }>();
  const connectionId = params.connectionId;
  const connections = useGetConnectionsQuery();
  const profile = useGetMerchantProfileQuery();
  const runs = useGetSyncRunsQuery(connectionId, { pollingInterval: 5000 });
  const [startSync, syncState] = useStartSyncMutation();
  const connection = connections.data?.find((item) => item.id === connectionId);
  const isOwner = profile.data?.role === "OWNER";

  async function queueSync(resource: SyncResource) {
    try { await startSync({ connectionId, resource }).unwrap(); }
    catch { /* Error shown inline below. */ }
  }

  if (connections.isLoading) return <ConnectionSkeleton rows={3} />;
  if (connections.isError) return <ConnectionQueryError title={t("detail.loadError")} onRetry={() => void connections.refetch()} />;
  if (!connection) return <EmptyState title={t("detail.notFound")} description={t("detail.notFoundDescription")} action={<Button asChild variant="outline" className="rounded-lg"><Link href="/connections">{t("common.back")}</Link></Button>} />;

  const canSync = isOwner && connection.status === "CONNECTED";
  // PageHeader accepts plain text; isolate provider values without HTML.
  const description = connection.storeDomain != null ? `\u2066${connection.storeDomain}\u2069` : t.markup("common.storeId", {
    id: connection.externalStoreId,
    idValue: (value) => `\u2066${value}\u2069`,
  });

  return <div className="space-y-8">
    <PageHeader eyebrow={t("detail.eyebrow")} title={connection.storeName != null ? `\u2068${connection.storeName}\u2069` : t("detail.storeDetails")} description={description} action={canSync ? <Button className="h-10 rounded-lg" disabled={syncState.isLoading} onClick={() => void queueSync("ALL")}><RefreshCw className={`size-4 ${syncState.isLoading ? "motion-safe:animate-spin" : ""}`} />{t(syncState.isLoading ? "detail.queueingSync" : "detail.syncAll")}</Button> : undefined} />
    <div className="grid gap-4 md:grid-cols-3">
      <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">{t("detail.connectionStatus")}</p><div className="mt-3"><ConnectionStatusBadge status={connection.status} /></div></CardContent></Card>
      <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">{t("common.connected")}</p><p className="mt-3 text-sm font-medium"><bdi>{formatDate(connection.connectedAt)}</bdi></p></CardContent></Card>
      <Card><CardContent className="p-5"><p className="text-xs font-medium text-muted-foreground">{t("detail.lastVerified")}</p><p className="mt-3 text-sm font-medium">{connection.verifiedAt ? <bdi>{formatDate(connection.verifiedAt)}</bdi> : t("detail.unavailable")}</p></CardContent></Card>
    </div>
    {syncState.error && <ConnectionApiError error={syncState.error} className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive" />}
    <section className="space-y-4">
      <div><h2 className="text-base font-semibold">{t("detail.storeData")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("detail.storeDataDescription")}</p></div>
      <div className="grid gap-3 md:grid-cols-3">{resourceLinks.map(({ resource, href, icon: Icon }) => <Link key={resource} href={`/${href}?connectionId=${encodeURIComponent(connection.id)}`} className="group flex items-center justify-between gap-2 rounded-xl border bg-card p-4 transition hover:border-primary/30"><span className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary"><Icon className="size-[18px]" /></span><span className="text-sm font-medium">{t(`detail.resources.${resource}`)}</span></span><ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary rtl:rotate-180 rtl:group-hover:-translate-x-0.5" /></Link>)}</div>
    </section>
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-base font-semibold">{t("detail.activity")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("detail.activityDescription", { limit: numberFormat.format(20) })}</p></div>{canSync && <Button variant="outline" size="sm" className="rounded-lg" disabled={syncState.isLoading} onClick={() => void queueSync("ALL")}><RefreshCw className="size-3.5" />{t("detail.runSync")}</Button>}</div>
      {runs.isLoading ? <ConnectionSkeleton rows={3} /> : runs.isError ? <ConnectionQueryError title={t("detail.activityError")} onRetry={() => void runs.refetch()} /> : runs.data?.length ? <div className="overflow-hidden rounded-xl border bg-card"><Table>
        <TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40"><TableHead className="ps-4 text-start">{t("detail.import")}</TableHead><TableHead className="text-start">{t("common.status")}</TableHead><TableHead className="text-start">{t("detail.records")}</TableHead><TableHead className="text-start">{t("detail.started")}</TableHead><TableHead className="pe-4 text-end">{t("detail.runId")}</TableHead></TableRow></TableHeader>
        <TableBody>{runs.data.map((run) => <TableRow key={run.id}>
          <TableCell className="min-w-40 ps-4"><p className="font-medium">{t(`detail.resources.${run.resource}`)}</p>{run.status === "FAILED" && (run.errorKey || run.errorMessage) && <p className="mt-1 max-w-xs whitespace-normal text-xs text-destructive">{t(`detail.syncErrors.${syncErrorKey(run)}`)}</p>}</TableCell>
          <TableCell><ConnectionStatusBadge status={run.status} /></TableCell>
          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{t.rich("detail.recordCounts", { fetched: numberFormat.format(run.fetchedCount), saved: numberFormat.format(run.upsertedCount), number: (chunks) => <bdi dir="ltr" className="tabular-nums">{chunks}</bdi> })}</TableCell>
          <TableCell className="whitespace-nowrap text-muted-foreground"><bdi>{formatDate(run.createdAt)}</bdi></TableCell>
          <TableCell className="pe-4 text-end"><Badge variant="outline" className="rounded-full font-mono text-[10px]"><bdi dir="ltr">{run.id.slice(0, 8)}</bdi></Badge></TableCell>
        </TableRow>)}</TableBody>
      </Table></div> : <EmptyState title={t("detail.noSyncs")} description={t("detail.noSyncsDescription")} action={isOwner && <Button className="rounded-lg" onClick={() => void queueSync("ALL")} disabled={syncState.isLoading}><RefreshCw className="size-4" />{t("detail.startSync")}</Button>} />}
    </section>
  </div>;
}

function syncErrorKey(run: SyncRun) {
  switch (run.errorKey) {
    case "errors.sync.queue_failed": return run.errorMessage === "Initial sync could not be queued" ? "initialQueueFailed" : "queueFailed";
    case "errors.sync.queue_reconciliation_failed": return "queueUnverified";
    case "errors.sync.reauth_required": return "reauthorize";
    case "errors.sync.connection_inactive": return "connectionInactive";
    case "errors.sync.pagination_invalid": return "invalidPagination";
    default: return "failed";
  }
}
