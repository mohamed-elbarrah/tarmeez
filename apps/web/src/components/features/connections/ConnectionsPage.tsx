"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Beaker, Megaphone, RefreshCw, Store, Unplug } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/QueryState";
import { ConnectSallaDialog } from "@/components/features/connections/ConnectSallaDialog";
import { ConnectMetaDialog } from "@/components/features/connections/ConnectMetaDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDisconnectConnectionMutation, useGetConnectionsQuery, useStartSyncMutation } from "@/services/connectionsApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import type { StoreConnection } from "@/types/merchant.types";
import { useDisconnectAdAccountMutation, useGenerateMetaTestAccountMutation, useGetAdAccountsQuery, useSyncAdAccountMutation } from "@/services/adsApi";
import type { AdAccountConnection } from "@/types/ads.types";
import { ConnectionApiError, ConnectionQueryError, ConnectionSkeleton, ConnectionStatusBadge, useConnectionDate } from "./ConnectionUi";

export function ConnectionsPage() {
  const t = useTranslations("Connections");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [metaDialogOpen, setMetaDialogOpen] = useState(false);
  const profileQuery = useGetMerchantProfileQuery();
  const profile = profileQuery.data;
  const connections = useGetConnectionsQuery();
  const profileLoading = profileQuery.isLoading;
  const isOwner = profile?.role === "OWNER";
  const adAccounts = useGetAdAccountsQuery();
  const [generateTestAccount, generateState] = useGenerateMetaTestAccountMutation();

  return <div className="space-y-8">
    <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")} description={t("list.description")} action={isOwner && !profileLoading ? <Button className="min-h-11 rounded-lg" onClick={() => setDialogOpen(true)}><Store className="size-4" />{t("common.connectSalla")}</Button> : undefined} />
    {profileQuery.isError && <ConnectionQueryError title={t("list.permissionsError")} onRetry={() => void profileQuery.refetch()} />}
    {profileLoading && <ConnectionSkeleton rows={1} />}
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-sm font-semibold">{t("list.storesTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("list.storesDescription")}</p></div><Badge variant="outline" className="shrink-0 rounded-full">{t("list.readOnly")}</Badge></div>
      {connections.isLoading ? <ConnectionSkeleton rows={3} /> : connections.isError ? <ConnectionQueryError title={t("list.storesError")} onRetry={() => void connections.refetch()} /> : connections.data?.length ? <div className="overflow-x-auto rounded-xl border bg-card"><Table className="min-w-[760px]">
        <TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40"><TableHead className="ps-4 text-start">{t("list.store")}</TableHead><TableHead className="text-start">{t("list.platform")}</TableHead><TableHead className="text-start">{t("common.status")}</TableHead><TableHead className="text-start">{t("common.connected")}</TableHead><TableHead className="pe-4 text-end">{t("list.actions")}</TableHead></TableRow></TableHeader>
        <TableBody>{connections.data.map((connection) => <ConnectionRow key={connection.id} connection={connection} isOwner={isOwner && !profileLoading} />)}</TableBody>
      </Table></div> : <EmptyState title={t(profileLoading ? "list.checkingPermissions" : "list.noStores")} description={t(profileLoading ? "list.checkingDescription" : isOwner ? "list.noStoresOwner" : "list.noStoresMember")} action={isOwner && !profileLoading ? <Button className="rounded-lg" onClick={() => setDialogOpen(true)}><Store className="size-4" />{t("common.connectSalla")}</Button> : undefined} />}
    </section>
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-sm font-semibold">{t("list.metaTitle")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("list.metaDescription")}</p></div>{isOwner && !profileLoading && <div className="flex flex-wrap gap-2"><Button variant="outline" className="min-h-11 rounded-lg" disabled={generateState.isLoading} onClick={() => { void generateTestAccount().unwrap().catch(() => undefined); }}><Beaker className="size-4" />{t(generateState.isLoading ? "list.generatingTestAccount" : "list.generateTestAccount")}</Button><Button variant="outline" className="min-h-11 rounded-lg" onClick={() => setMetaDialogOpen(true)}><Megaphone className="size-4" />{t("common.connectMeta")}</Button></div>}</div>
      {generateState.isError && <ConnectionApiError error={generateState.error} className="text-sm text-destructive" />}
      {generateState.data && <p role="status" className="text-sm text-muted-foreground">{t("list.testAccountGenerated", { name: generateState.data.name })}</p>}
      {adAccounts.isLoading ? <ConnectionSkeleton rows={2} /> : adAccounts.isError ? <ConnectionQueryError title={t("list.metaError")} onRetry={() => void adAccounts.refetch()} /> : adAccounts.data?.length ? <div className="overflow-x-auto rounded-xl border bg-card"><Table className="min-w-[760px]">
        <TableHeader><TableRow className="bg-muted/40 hover:bg-muted/40"><TableHead className="ps-4 text-start">{t("list.account")}</TableHead><TableHead className="text-start">{t("list.currency")}</TableHead><TableHead className="text-start">{t("common.status")}</TableHead><TableHead className="text-start">{t("list.lastSync")}</TableHead><TableHead className="pe-4 text-end">{t("list.actions")}</TableHead></TableRow></TableHeader>
        <TableBody>{adAccounts.data.map((account) => <MetaAccountRow key={account.id} account={account} isOwner={isOwner && account.ownerUserId === profile?.user.id} />)}</TableBody>
      </Table></div> : <EmptyState title={t("list.noMeta")} description={t(isOwner ? "list.noMetaOwner" : "list.noMetaMember")} action={isOwner ? <Button className="rounded-lg" onClick={() => setMetaDialogOpen(true)}><Megaphone className="size-4" />{t("common.connectMeta")}</Button> : undefined} />}
    </section>
    <ConnectSallaDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    <ConnectMetaDialog open={metaDialogOpen} onOpenChange={setMetaDialogOpen} />
  </div>;
}

function MetaAccountRow({ account, isOwner }: { account: AdAccountConnection; isOwner: boolean }) {
  const t = useTranslations("Connections");
  const formatDate = useConnectionDate();
  const [sync, syncState] = useSyncAdAccountMutation();
  const [disconnect, disconnectState] = useDisconnectAdAccountMutation();
  async function runSync() { try { await sync(account.id).unwrap(); } catch { /* Inline state below communicates the failure. */ } }
  async function runDisconnect() { try { await disconnect(account.id).unwrap(); } catch { /* Inline state below communicates the failure. */ } }
  return <TableRow>
    <TableCell className="min-w-56 ps-4"><div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary"><Megaphone className="size-4" /></span><div className="min-w-0"><p className="truncate font-medium"><bdi>{account.name}</bdi></p><p className="mt-0.5 truncate text-xs text-muted-foreground"><bdi dir="ltr">{account.externalAccountId}</bdi></p></div></div></TableCell>
    <TableCell><bdi dir="ltr">{account.currency ?? "—"}</bdi></TableCell>
     <TableCell><div className="flex flex-wrap items-center gap-2"><ConnectionStatusBadge status={account.status} />{account.isTestAccount && <Badge variant="secondary" className="rounded-full">{t("list.testAccount")}</Badge>}</div></TableCell>
    <TableCell className="whitespace-nowrap text-muted-foreground">{account.lastMetricsSyncAt ? <bdi>{formatDate(account.lastMetricsSyncAt)}</bdi> : t("list.notSynced")}</TableCell>
    <TableCell className="pe-4"><div className="flex justify-end gap-1.5">
      <Button asChild variant="outline" size="sm" className="min-h-11 rounded-lg"><Link href={`/ads?accountId=${account.id}`}>{t("list.campaigns")} <ArrowRight className="size-3.5 rtl:rotate-180" /></Link></Button>
      {isOwner && account.status === "CONNECTED" && !account.isTestAccount && <Button size="sm" variant="outline" className="min-h-11 rounded-lg" disabled={syncState.isLoading} onClick={() => void runSync()}><RefreshCw className={`size-3.5 ${syncState.isLoading ? "motion-safe:animate-spin" : ""}`} />{t("common.sync")}</Button>}
      {isOwner && <Button variant="ghost" size="sm" className="min-h-11 text-destructive" disabled={disconnectState.isLoading} onClick={() => void runDisconnect()}>{t(disconnectState.isLoading ? "common.disconnecting" : "list.disconnect")}</Button>}
    </div>{(syncState.error || disconnectState.error) && <ConnectionApiError error={syncState.error ?? disconnectState.error} className="mt-1 whitespace-normal text-end text-xs text-destructive" />}</TableCell>
  </TableRow>;
}

function ConnectionRow({ connection, isOwner }: { connection: StoreConnection; isOwner: boolean }) {
  const t = useTranslations("Connections");
  const formatDate = useConnectionDate();
  const [startSync, syncState] = useStartSyncMutation();
  const [disconnect, setDisconnect] = useState(false);
  const [disconnectConnection, disconnectState] = useDisconnectConnectionMutation();
  async function runSync() {
    try { await startSync({ connectionId: connection.id, resource: "ALL" }).unwrap(); }
    catch { /* Error shown inline. */ }
  }
  async function confirmDisconnect() {
    try { await disconnectConnection(connection.id).unwrap(); setDisconnect(false); }
    catch { /* Error shown in the confirmation dialog. */ }
  }
  const canSync = isOwner && connection.status === "CONNECTED";
  return <TableRow>
    <TableCell className="min-w-56 ps-4"><div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary"><Store className="size-4" /></span><div className="min-w-0"><p className="truncate font-medium"><bdi>{connection.storeName ?? t("common.sallaStore")}</bdi></p><p className="mt-0.5 truncate text-xs text-muted-foreground">{connection.storeDomain ? <bdi dir="ltr">{connection.storeDomain}</bdi> : t.rich("common.storeId", { id: connection.externalStoreId, idValue: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}</p></div></div></TableCell>
    <TableCell><Badge variant="outline" className="rounded-full">{t("common.salla")}</Badge></TableCell>
    <TableCell><ConnectionStatusBadge status={connection.status} /></TableCell>
    <TableCell className="whitespace-nowrap text-muted-foreground"><bdi>{formatDate(connection.connectedAt)}</bdi></TableCell>
    <TableCell className="pe-4"><div className="flex items-center justify-end gap-1.5">
      <Button asChild variant="outline" size="sm" className="min-h-11 rounded-lg"><Link href={`/connections/${connection.id}`}>{t("list.details")} <ArrowRight className="size-3.5 rtl:rotate-180" /></Link></Button>
      {canSync && <Button size="sm" className="min-h-11 rounded-lg" disabled={syncState.isLoading} onClick={() => void runSync()}><RefreshCw className={`size-3.5 ${syncState.isLoading ? "motion-safe:animate-spin" : ""}`} />{t(syncState.isLoading ? "list.queueing" : "common.sync")}</Button>}
      {isOwner && <Button variant="ghost" size="icon" aria-label={t("list.disconnectLabel", { name: connection.storeName ? `\u2068${connection.storeName}\u2069` : t("common.sallaStore") })} onClick={() => setDisconnect(true)} className="size-11 text-muted-foreground hover:text-destructive"><Unplug className="size-4" /></Button>}
    </div>{(syncState.error || disconnectState.error) && <ConnectionApiError error={syncState.error ?? disconnectState.error} className="mt-1 whitespace-normal text-end text-xs text-destructive" />}
      <AlertDialog open={disconnect} onOpenChange={setDisconnect}><AlertDialogContent><AlertDialogHeader className="sm:group-data-[size=default]/alert-dialog-content:text-start"><AlertDialogTitle>{t("list.disconnectTitle")}</AlertDialogTitle><AlertDialogDescription>{t("list.disconnectDescription")}</AlertDialogDescription>{disconnectState.error && <ConnectionApiError error={disconnectState.error} className="text-sm text-destructive" />}</AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={disconnectState.isLoading}>{t("common.cancel")}</AlertDialogCancel><AlertDialogAction asChild><Button variant="destructive" onClick={(event) => { event.preventDefault(); void confirmDisconnect(); }} disabled={disconnectState.isLoading}>{t(disconnectState.isLoading ? "common.disconnecting" : "list.disconnectStore")}</Button></AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </TableCell>
  </TableRow>;
}
