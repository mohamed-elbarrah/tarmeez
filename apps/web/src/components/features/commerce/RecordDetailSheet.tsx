"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { direction } from "@/i18n/locale";
import type { CustomerRecord, OrderRecord, ProductRecord } from "@/types/merchant.types";
import { formatDate, formatMoney, formatNumber, missingValue } from "./commerce-format";

interface RecordDetailSheetProps {
  resource: "products" | "orders" | "customers";
  record: ProductRecord | OrderRecord | CustomerRecord | null;
  onOpenChange: (open: boolean) => void;
}

export function RecordDetailSheet({ resource, record, onOpenChange }: RecordDetailSheetProps) {
  const t = useTranslations("Commerce");
  const dir = direction(useLocale());
  const detailTitle = t(`${resource}.detailsTitle`);
  let title: ReactNode = detailTitle;
  if (record && "reference" in record) {
    title = t.rich("orders.orderTitle", {
      value: record.reference ? `#${record.reference}` : record.externalId,
      reference: (chunks) => <bdi dir="ltr">{chunks}</bdi>,
    });
  } else if (record?.name?.trim()) {
    title = <bdi>{record.name}</bdi>;
  }

  return (
    <Sheet open={!!record} onOpenChange={onOpenChange}>
      <SheetContent
        dir={dir}
        side={dir === "rtl" ? "left" : "right"}
        showCloseButton={false}
        className="gap-0 overflow-y-auto p-0 data-[side=left]:w-full data-[side=right]:w-full data-[side=left]:sm:max-w-xl data-[side=right]:sm:max-w-xl"
      >
        <SheetHeader className="border-b px-6 py-6 pe-14 text-start">
          <Badge variant="outline" className="w-fit rounded-full">{detailTitle}</Badge>
          <SheetTitle className="mt-1 text-xl wrap-anywhere">{title}</SheetTitle>
          <SheetDescription>{t("sheet.description")}</SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button variant="ghost" size="icon-sm" className="absolute end-3 top-3" aria-label={t("sheet.close")}>
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        {record && (
          <div className="space-y-7 px-6 py-6">
            {"productType" in record ? <ProductDetails record={record} />
              : "reference" in record ? <OrderDetails record={record} />
                : <CustomerDetails record={record} />}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ProductDetails({ record }: { record: ProductRecord }) {
  const t = useTranslations("Commerce");
  return (
    <>
      <section>
        <SectionHeading>{t("sheet.catalog")}</SectionHeading>
        <DetailGrid>
          <Detail label={t("fields.productName")} value={record.name} />
          <Detail label={t("fields.sku")} value={record.sku} />
          <Detail label={t("fields.type")} value={record.productType} />
          <Detail label={t("fields.status")} value={record.status} />
          <Detail label={t("fields.productId")} value={record.externalId} mono />
        </DetailGrid>
        {record.description && (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground">{t("fields.description")}</p>
            <p className="mt-1.5 max-h-32 overflow-y-auto text-sm leading-6 wrap-anywhere whitespace-pre-wrap"><bdi>{record.description}</bdi></p>
          </div>
        )}
      </section>
      <section>
        <SectionHeading>{t("sheet.priceAvailability")}</SectionHeading>
        <DetailGrid>
          <Detail label={t("fields.price")} value={formatMoney(record.price, record.currency)} dir="ltr" />
          <Detail label={t("fields.salePrice")} value={formatMoney(record.salePrice, record.currency)} dir="ltr" />
          <Detail label={t("fields.quantity")} value={formatNumber(record.quantity)} dir="ltr" />
          <Detail label={t("fields.availability")} value={record.isAvailable === null ? null : t(record.isAvailable ? "values.available" : "values.unavailable")} />
        </DetailGrid>
      </section>
      <SyncDetails updatedAt={record.sourceUpdatedAt} syncedAt={record.lastSyncedAt} />
    </>
  );
}

function OrderDetails({ record }: { record: OrderRecord }) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  const itemCount = record.items?.length ?? 0;
  return (
    <>
      <section>
        <SectionHeading>{t("sheet.orderSummary")}</SectionHeading>
        <DetailGrid>
          <Detail label={t("fields.reference")} value={record.reference ? `#${record.reference}` : null} dir="ltr" />
          <Detail label={t("fields.status")} value={record.status} />
          <Detail label={t("fields.orderId")} value={record.externalId} mono />
          <Detail label={t("fields.placed")} value={formatDate(record.sourceCreatedAt, locale, "short")} />
          <Detail label={t("fields.customerRecordId")} value={record.customerId} mono />
        </DetailGrid>
      </section>
      <section>
        <SectionHeading>{t("sheet.amounts")}</SectionHeading>
        <DetailGrid>
          <Detail label={t("fields.subtotal")} value={formatMoney(record.subtotal, record.currency)} dir="ltr" />
          <Detail label={t("fields.discount")} value={formatMoney(record.discountTotal, record.currency)} dir="ltr" />
          <Detail label={t("fields.shipping")} value={formatMoney(record.shippingTotal, record.currency)} dir="ltr" />
          <Detail label={t("fields.tax")} value={formatMoney(record.taxTotal, record.currency)} dir="ltr" />
          <Detail label={t("fields.total")} value={formatMoney(record.total, record.currency)} dir="ltr" emphasize />
        </DetailGrid>
      </section>
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionHeading>{t("sheet.lineItems")}</SectionHeading>
          <span className="text-xs text-muted-foreground">{t("sheet.itemCount", { count: itemCount, items: formatNumber(itemCount) })}</span>
        </div>
        {itemCount ? (
          <div className="mt-3 overflow-hidden rounded-lg border">
            <Table aria-label={t("sheet.lineItems")}>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead scope="col" className="ps-3 text-start">{t("fields.item")}</TableHead>
                  <TableHead scope="col" className="text-start">{t("fields.quantity")}</TableHead>
                  <TableHead scope="col" className="pe-3 text-end">{t("fields.total")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="max-w-52 ps-3">
                      <p className="truncate font-medium"><bdi>{item.name ?? t("sheet.unnamedItem")}</bdi></p>
                      {item.sku && <p className="mt-0.5 truncate text-xs text-muted-foreground"><bdi>{item.sku}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi dir="ltr">{formatNumber(item.quantity)}</bdi></TableCell>
                    <TableCell className="pe-3 text-end tabular-nums"><bdi dir="ltr">{formatMoney(item.total, item.currency ?? record.currency)}</bdi></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : <p className="mt-3 rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">{t("sheet.noLineItems")}</p>}
      </section>
      <SyncDetails updatedAt={record.sourceUpdatedAt} syncedAt={record.lastSyncedAt} />
    </>
  );
}

function CustomerDetails({ record }: { record: CustomerRecord }) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  return (
    <>
      <section>
        <SectionHeading>{t("sheet.customerProfile")}</SectionHeading>
        <DetailGrid>
          <Detail label={t("fields.name")} value={record.name} />
          <Detail label={t("fields.customerId")} value={record.externalId} mono />
          <Detail label={t("fields.city")} value={record.city} />
          <Detail label={t("fields.country")} value={record.country} />
          <Detail label={t("fields.addedToStore")} value={formatDate(record.sourceCreatedAt, locale, "short")} />
          <Detail label={t("fields.lastUpdated")} value={formatDate(record.sourceUpdatedAt, locale, "short")} />
        </DetailGrid>
      </section>
      <section className="rounded-lg border border-muted bg-muted/30 p-4">
        <SectionHeading>{t("sheet.contactHidden")}</SectionHeading>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("sheet.contactPolicy")}</p>
      </section>
      <SyncDetails syncedAt={record.lastSyncedAt} />
    </>
  );
}

function SyncDetails({ updatedAt, syncedAt }: { updatedAt?: string | null; syncedAt: string }) {
  const t = useTranslations("Commerce");
  const locale = useLocale();
  return (
    <section>
      <SectionHeading>{t("sheet.syncInformation")}</SectionHeading>
      <DetailGrid>
        {updatedAt !== undefined && <Detail label={t("fields.sourceUpdated")} value={formatDate(updatedAt, locale, "short")} />}
        <Detail label={t("fields.lastSynced")} value={formatDate(syncedAt, locale, "short")} />
      </DetailGrid>
    </section>
  );
}

function DetailGrid({ children }: { children: ReactNode }) {
  return <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-4">{children}</dl>;
}

function Detail({ label, value, dir, mono = false, emphasize = false }: {
  label: string;
  value: string | null;
  dir?: "ltr";
  mono?: boolean;
  emphasize?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={`mt-1.5 wrap-anywhere ${emphasize ? "font-semibold" : "font-medium"} ${mono ? "font-mono text-xs" : "text-sm"}`}>
        <bdi dir={dir}>{value || missingValue}</bdi>
      </dd>
    </div>
  );
}

function SectionHeading({ children }: { children: ReactNode }) {
  return <h3 className="text-sm font-semibold">{children}</h3>;
}
