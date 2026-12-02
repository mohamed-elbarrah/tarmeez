"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Activity, ArrowRight, Boxes, CircleCheck, PlugZap, ShoppingBag, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { numericLocale } from "@/i18n/locale";
import { useGetConnectionsQuery, useGetSyncRunsQuery } from "@/services/connectionsApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import type { StoreConnection } from "@/types/merchant.types";

export function OverviewPage() {
  const t = useTranslations("Overview");
  const profile = useGetMerchantProfileQuery();
  const connections = useGetConnectionsQuery();
  const firstName = profile.data?.user.name.trim().split(/\s+/)[0];
  const owner = profile.data?.role === "OWNER";
  const activeCount = connections.data?.filter((item) => item.status === "CONNECTED").length ?? 0;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={t("eyebrow")}
        title={firstName ? t("welcomeName", { name: `\u2068${firstName}\u2069` }) : t("welcome")}
        description={t("description")}
        action={
          <Button asChild className="h-10 rounded-lg">
            <Link href="/connections"><PlugZap aria-hidden="true" className="size-4" />{t(connections.data?.length ? "manageConnections" : "connectStore")}</Link>
          </Button>
        }
      />
      {profile.isLoading ? <QuerySkeleton rows={1} /> : profile.isError || !profile.data ? (
        <QueryError title={t("profileError")} onRetry={() => void profile.refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard icon={Activity} label={t("connectionCount")} value={connections.isLoading ? "…" : connections.isError ? "—" : <bdi dir="ltr">{activeCount.toLocaleString(numericLocale)}</bdi>} detail={t("activeConnections")} />
          <SummaryCard icon={CircleCheck} label={t("workspaceStatus")} value={t(profile.data.merchant.status === "ACTIVE" ? "active" : "paused")} detail={t(owner ? "ownerDetail" : "viewerDetail")} />
          <SummaryCard icon={Users} label={t("access")} value={t(owner ? "owner" : "viewer")} detail={t(owner ? "manageWorkspace" : "readOnly")} />
        </div>
      )}

      {connections.isLoading ? <QuerySkeleton rows={2} /> : connections.isError ? (
        <QueryError title={t("connectionsError")} onRetry={() => void connections.refetch()} />
      ) : connections.data?.length ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><h2 className="text-base font-semibold tracking-tight">{t("connectedStores")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("connectedStoresDescription")}</p></div>
            <Button asChild variant="ghost" size="sm"><Link href="/connections" aria-label={t("viewAllConnections")}>{t("viewAll")}<ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" /></Link></Button>
          </div>
          <div className="grid gap-4 xl:grid-cols-2">{connections.data.map((connection) => <ConnectionOverviewCard key={connection.id} connection={connection} />)}</div>
        </section>
      ) : (
        <EmptyState title={t("firstStore")} description={t("firstStoreDescription")} action={<Button asChild className="rounded-lg"><Link href="/connections">{t("exploreConnections")}<ArrowRight aria-hidden="true" className="size-4 rtl:rotate-180" /></Link></Button>} />
      )}

      <section className="grid gap-4 md:grid-cols-2">
        <NextStepCard icon={Boxes} title={t("catalogTitle")} description={t("catalogDescription")} href="/products" />
        <NextStepCard icon={ShoppingBag} title={t("ordersTitle")} description={t("ordersDescription")} href="/orders" />
      </section>
    </div>
  );
}

interface SummaryCardProps { icon: typeof Activity; label: string; value: ReactNode; detail: string }

function SummaryCard({ icon: Icon, label, value, detail }: SummaryCardProps) {
  return <Card className="gap-3 py-5"><CardContent className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary"><Icon aria-hidden="true" className="size-[18px]" /></span></CardContent></Card>;
}

function ConnectionOverviewCard({ connection }: { connection: StoreConnection }) {
  const t = useTranslations("Overview");
  const runs = useGetSyncRunsQuery(connection.id);
  const latest = runs.data?.[0];
  return <Link href={`/connections/${connection.id}`} className="group rounded-xl border bg-card p-5 transition hover:border-primary/30 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{connection.storeName ? <bdi>{connection.storeName}</bdi> : t("sallaStore")}</p>
        <p className="mt-1 truncate text-xs text-muted-foreground"><bdi dir="ltr">{connection.storeDomain ?? connection.externalStoreId}</bdi></p>
      </div>
      <StatusBadge status={connection.status} />
    </div>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
      <span>{runs.isLoading ? t("checkingSync") : runs.isError ? t("syncError") : latest ? t.rich("syncSummary", {
        resource: t(`resource.${latest.resource}`),
        count: latest.upsertedCount,
        formattedCount: latest.upsertedCount.toLocaleString(numericLocale),
        number: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
      }) : t("noSync")}</span>
      {latest && <StatusBadge status={latest.status} />}
    </div>
  </Link>;
}

interface NextStepCardProps { icon: typeof Boxes; title: string; description: string; href: "/products" | "/orders" }

function NextStepCard({ icon: Icon, title, description, href }: NextStepCardProps) {
  const t = useTranslations("Overview");
  return <Card className="transition hover:border-primary/25"><CardHeader className="flex flex-row items-start gap-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary"><Icon aria-hidden="true" className="size-5" /></span><div className="space-y-1"><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></div></CardHeader><CardContent><Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={href} aria-label={t("openStep", { title })}>{t("open")}<ArrowRight aria-hidden="true" className="size-3.5 rtl:rotate-180" /></Link></Button></CardContent></Card>;
}
