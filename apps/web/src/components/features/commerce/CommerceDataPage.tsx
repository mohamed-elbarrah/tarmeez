"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { AlertCircle, ChevronLeft, ChevronRight, Eye, RefreshCw, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/QueryState";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useGetConnectionsQuery, useGetCustomersQuery, useGetOrdersQuery, useGetProductsQuery } from "@/services/connectionsApi";
import type { ConnectionStatus, CustomerRecord, OrderRecord, ProductRecord } from "@/types/merchant.types";
import { formatDate, formatMoney, formatNumber, missingValue } from "./commerce-format";
import { RecordDetailSheet } from "./RecordDetailSheet";

type Resource = "products" | "orders" | "customers";
interface CommerceDataPageProps { resource: Resource }
const PAGE_SIZE = 25;
const columns = {
  products: ["product", "sku", "status", "price", "availability", "details"],
  orders: ["order", "status", "items", "date", "total", "details"],
  customers: ["customer", "location", "added", "recordId", "details"],
} as const;

export function CommerceDataPage({ resource }: CommerceDataPageProps) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedConnectionId = searchParams.get("connectionId") ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
  const connections = useGetConnectionsQuery();
  const [selectedRecord, setSelectedRecord] = useState<ProductRecord | OrderRecord | CustomerRecord | null>(null);
  const connectionId = requestedConnectionId || connections.data?.[0]?.id || "";
  const isProduct = resource === "products";
  const isOrder = resource === "orders";
  const products = useGetProductsQuery({ connectionId, page, perPage: PAGE_SIZE }, { skip: !connectionId || !isProduct });
  const orders = useGetOrdersQuery({ connectionId, page, perPage: PAGE_SIZE }, { skip: !connectionId || !isOrder });
  const customers = useGetCustomersQuery({ connectionId, page, perPage: PAGE_SIZE }, { skip: !connectionId || resource !== "customers" });
  const result = isProduct ? products : isOrder ? orders : customers;
  const connection = connections.data?.find((item) => item.id === connectionId);

  useEffect(() => {
    if (!connections.data?.length) return;
    if (!requestedConnectionId || !connections.data.some((item) => item.id === requestedConnectionId)) {
      const next = new URLSearchParams(searchParams.toString());
      next.set("connectionId", connections.data[0].id);
      next.delete("page");
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  }, [connections.data, pathname, requestedConnectionId, router, searchParams]);

  function setPage(nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("connectionId", connectionId);
    if (nextPage <= 1) next.delete("page"); else next.set("page", String(nextPage));
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  function setConnection(nextConnectionId: string) {
    const next = new URLSearchParams(searchParams.toString());
    next.set("connectionId", nextConnectionId);
    next.delete("page");
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }

  const rows = isProduct ? products.data?.data : isOrder ? orders.data?.data : customers.data?.data;
  const meta = isProduct ? products.data?.meta : isOrder ? orders.data?.meta : customers.data?.meta;
  const fetching = result.isLoading;
  const failed = result.isError;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={t("list.eyebrow")}
        title={t(`${resource}.title`)}
        description={t(`${resource}.description`)}
        action={connections.data?.length ? (
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">{t("list.selectStore")}</span>
            <Store aria-hidden="true" className="size-4 text-muted-foreground" />
            <select value={connectionId} onChange={(event) => setConnection(event.target.value)} className="h-10 min-w-44 rounded-lg border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {connections.data.map((item) => (
                <option key={item.id} value={item.id} dir="auto">{item.storeName ?? item.storeDomain ?? t("list.sallaStore")}</option>
              ))}
            </select>
          </label>
        ) : undefined}
      />
      {connections.isLoading ? <ListSkeleton rows={3} /> : connections.isError ? (
        <ListError title={t("list.storesError")} onRetry={() => void connections.refetch()} />
      ) : !connections.data?.length ? (
        <EmptyState title={t("list.noStoreTitle")} description={t("list.noStoreDescription")} action={(
          <Button asChild className="rounded-lg"><Link href="/connections">{t("list.connectStore")}</Link></Button>
        )} />
      ) : connection && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm text-muted-foreground">
                {t.rich("list.showingFrom", {
                  name: connection.storeName ?? connection.storeDomain ?? t("list.sallaStore"),
                  store: (chunks) => <bdi className="font-medium text-foreground">{chunks}</bdi>,
                })}
              </p>
              <ConnectionBadge status={connection.status} />
            </div>
            <p className="text-xs text-muted-foreground">
              {t.rich("list.synced", {
                value: formatDate(connection.verifiedAt ?? connection.connectedAt, locale),
                date: (chunks) => <bdi>{chunks}</bdi>,
              })}
            </p>
          </div>
          {fetching ? <ListSkeleton rows={6} /> : failed ? (
            <ListError title={t(`${resource}.error`)} onRetry={() => void result.refetch()} />
          ) : rows?.length ? (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table aria-label={t(`${resource}.title`)}>
                <TableHeader><DataTableHeader resource={resource} /></TableHeader>
                <TableBody>
                  {isProduct ? products.data?.data.map((item) => <ProductRow key={item.id} item={item} onViewDetails={() => setSelectedRecord(item)} />)
                    : isOrder ? orders.data?.data.map((item) => <OrderRow key={item.id} item={item} onViewDetails={() => setSelectedRecord(item)} />)
                      : customers.data?.data.map((item) => <CustomerRow key={item.id} item={item} onViewDetails={() => setSelectedRecord(item)} />)}
                </TableBody>
              </Table>
              <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <span>{t("list.pagination", {
                  count: meta?.total ?? 0,
                  total: formatNumber(meta?.total ?? 0),
                  page: formatNumber(meta?.page ?? page),
                  pages: formatNumber(Math.max(meta?.totalPages ?? 1, 1)),
                })}</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" className="h-8 rounded-lg" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    <ChevronLeft aria-hidden="true" className="size-3.5 rtl:rotate-180" />{t("list.previous")}
                  </Button>
                  <Button variant="outline" size="sm" className="h-8 rounded-lg" disabled={!meta || page >= meta.totalPages} onClick={() => setPage(page + 1)}>
                    {t("list.next")}<ChevronRight aria-hidden="true" className="size-3.5 rtl:rotate-180" />
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState title={t(`${resource}.empty`)} description={t("list.emptyDescription")} action={(
              <Button asChild variant="outline" className="rounded-lg"><Link href={`/connections/${connection.id}`}>{t("list.syncActivity")}</Link></Button>
            )} />
          )}
          <p className="text-xs text-muted-foreground">{t("list.readOnly")}</p>
        </>
      )}
      <RecordDetailSheet resource={resource} record={selectedRecord} onOpenChange={(open) => !open && setSelectedRecord(null)} />
    </div>
  );
}

function DataTableHeader({ resource }: { resource: Resource }) {
  const t = useTranslations("Commerce.fields");
  return (
    <TableRow className="bg-muted/40 hover:bg-muted/40">
      {columns[resource].map((field, index) => (
        <TableHead key={field} scope="col" className={field === "details" ? "pe-4 text-end" : field === "price" || field === "total" ? "text-end" : index === 0 ? "ps-4 text-start" : "text-start"}>
          {t(field)}
        </TableHead>
      ))}
    </TableRow>
  );
}

function ProductRow({ item, onViewDetails }: { item: ProductRecord; onViewDetails: () => void }) {
  const t = useTranslations("Commerce");
  const name = item.name.trim() ? item.name : t("fields.product");
  return (
    <TableRow>
      <TableCell className="max-w-64 ps-4">
        <p className="truncate font-medium"><bdi>{name}</bdi></p>
        <p className="mt-1 truncate text-xs text-muted-foreground"><bdi>{item.productType ?? t("fields.product")}</bdi></p>
      </TableCell>
      <TableCell className="text-muted-foreground"><bdi>{item.sku || missingValue}</bdi></TableCell>
      <TableCell><Badge variant="outline" className="rounded-full"><bdi>{item.status ?? t("values.unknown")}</bdi></Badge></TableCell>
      <TableCell className="text-end tabular-nums"><bdi dir="ltr">{formatMoney(item.salePrice ?? item.price, item.currency)}</bdi></TableCell>
      <TableCell>
        {item.isAvailable === null ? missingValue : (
          <span className={item.isAvailable ? "text-emerald-700" : "text-muted-foreground"}>{t(item.isAvailable ? "values.available" : "values.unavailable")}</span>
        )}
      </TableCell>
      <DetailsCell resource="products" name={name} onClick={onViewDetails} />
    </TableRow>
  );
}

function OrderRow({ item, onViewDetails }: { item: OrderRecord; onViewDetails: () => void }) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  const reference = item.reference ? `#${item.reference}` : item.externalId;
  return (
    <TableRow>
      <TableCell className="ps-4">
        <p className="font-medium">{item.reference ? <bdi dir="ltr">{reference}</bdi> : t.rich("orders.orderTitle", { value: reference, reference: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}</p>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground"><bdi>{item.externalId}</bdi></p>
      </TableCell>
      <TableCell><Badge variant="outline" className="rounded-full"><bdi>{item.status ?? t("values.unknown")}</bdi></Badge></TableCell>
      <TableCell className="text-muted-foreground"><bdi dir="ltr">{formatNumber(item.items?.length ?? 0)}</bdi></TableCell>
      <TableCell className="text-muted-foreground"><bdi>{formatDate(item.sourceCreatedAt, locale)}</bdi></TableCell>
      <TableCell className="text-end font-medium tabular-nums"><bdi dir="ltr">{formatMoney(item.total, item.currency)}</bdi></TableCell>
      <DetailsCell resource="orders" name={reference} onClick={onViewDetails} />
    </TableRow>
  );
}

function CustomerRow({ item, onViewDetails }: { item: CustomerRecord; onViewDetails: () => void }) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  const name = item.name?.trim() ? item.name : t("customers.unnamed");
  return (
    <TableRow>
      <TableCell className="max-w-64 ps-4">
        <p className="truncate font-medium"><bdi>{name}</bdi></p>
        <p className="mt-1 text-xs text-muted-foreground">{t("customers.record")}</p>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {item.city && item.country ? t.rich("list.locationPair", {
          city: item.city,
          country: item.country,
          cityTag: (chunks) => <bdi>{chunks}</bdi>,
          countryTag: (chunks) => <bdi>{chunks}</bdi>,
        }) : <bdi>{item.city || item.country || missingValue}</bdi>}
      </TableCell>
      <TableCell className="text-muted-foreground"><bdi>{formatDate(item.sourceCreatedAt, locale)}</bdi></TableCell>
      <TableCell className="font-mono text-xs text-muted-foreground"><bdi>{item.externalId}</bdi></TableCell>
      <DetailsCell resource="customers" name={name} onClick={onViewDetails} />
    </TableRow>
  );
}

function DetailsCell({ resource, name, onClick }: { resource: Resource; name: string; onClick: () => void }) {
  const t = useTranslations("Commerce");
  return (
    <TableCell className="pe-4 text-end">
      <Button type="button" variant="ghost" size="sm" className="h-8 rounded-lg px-2.5 text-primary" onClick={onClick} aria-haspopup="dialog">
        <Eye aria-hidden="true" className="size-3.5" />
        <span aria-hidden="true">{t("fields.details")}</span>
        <span className="sr-only">{t.rich(`${resource}.viewDetails`, { value: name, name: (chunks: ReactNode) => <bdi>{chunks}</bdi> })}</span>
      </Button>
    </TableCell>
  );
}

function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const t = useTranslations("Commerce.list.connectionStatus");
  const variant = status === "CONNECTED" ? "secondary" : status === "REAUTH_REQUIRED" ? "destructive" : "outline";
  const dot = status === "CONNECTED" ? "bg-emerald-500" : status === "REAUTH_REQUIRED" ? "bg-destructive" : "bg-muted-foreground";
  return <Badge variant={variant} className="gap-1.5 rounded-full border-transparent px-2.5 py-1 font-medium"><span className={`size-1.5 rounded-full ${dot}`} aria-hidden="true" />{t(status)}</Badge>;
}

function ListSkeleton({ rows }: { rows: number }) {
  const t = useTranslations("Commerce.list");
  return <div role="status" aria-label={t("loading")} className="space-y-3">{Array.from({ length: rows }, (_, index) => <Skeleton key={index} className="h-14 w-full rounded-lg" />)}</div>;
}

function ListError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const t = useTranslations("Commerce.list");
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-destructive/20 bg-destructive/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-destructive" />
        <div><p className="text-sm font-medium">{title}</p><p className="mt-1 text-sm text-muted-foreground">{t("retryHint")}</p></div>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}><RefreshCw aria-hidden="true" className="size-3.5" />{t("retry")}</Button>
    </div>
  );
}
