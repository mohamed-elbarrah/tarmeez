"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { useGetAdAccountsQuery, useGetAdCampaignsQuery, useSyncAdAccountMutation } from "@/services/adsApi";
import { getApiErrorMessage } from "@/lib/api-error";

export function ConnectedCampaigns({ accountId }: { accountId: string }) {
  const [page, setPage] = useState(1);
  const accounts = useGetAdAccountsQuery();
  const account = accounts.data?.find((item) => item.id === accountId);
  const campaigns = useGetAdCampaignsQuery({ accountId, page, perPage: 25 }, { skip: account?.status !== "CONNECTED" });
  const [sync, syncState] = useSyncAdAccountMutation();
  const rows = campaigns.currentData?.data ?? [];
  const hasNext = page < (campaigns.currentData?.meta.totalPages ?? 0);

  return <div className="space-y-5">
    <Link href="/ads" className="text-sm font-medium text-primary hover:underline">← Marketing overview</Link>
    <PageHeader eyebrow="Connected Meta account" title={account?.name ?? "Connected campaigns"} description="Live campaign status and latest available daily figures."
      action={account?.status === "CONNECTED" ? <Button variant="outline" disabled={syncState.isLoading} onClick={() => void sync(accountId)}>{syncState.isLoading ? "Queueing…" : "Refresh account"}</Button> : undefined} />
    {syncState.isSuccess && <p role="status" className="text-sm text-muted-foreground">Refresh queued.</p>}
    {syncState.error && <p role="alert" className="text-sm text-destructive">{getApiErrorMessage(syncState.error)}</p>}
    {accounts.isLoading || campaigns.isFetching ? <QuerySkeleton rows={5} />
      : accounts.isError ? <QueryError title="Couldn’t load ad accounts" onRetry={() => void accounts.refetch()} />
      : account?.status !== "CONNECTED" ? <EmptyState title="This account is not connected" description="Check the account status in Connections." action={<Button asChild variant="outline"><Link href="/connections">Open Connections</Link></Button>} />
      : campaigns.isError ? <QueryError title="Couldn’t load campaigns" onRetry={() => void campaigns.refetch()} />
      : !rows.length ? <EmptyState title="No campaigns on this page" description={page === 1 ? "The first Meta import may still be running." : "Go back to the previous page."} />
      : <div className="overflow-x-auto rounded-xl border bg-card"><table className="w-full text-left text-sm tabular-nums">
        <thead className="bg-muted/40"><tr>{["Campaign", "Status", "Report date", "Spend", "Impressions", "Clicks"].map((heading) => <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 font-medium">{heading}</th>)}</tr></thead>
        <tbody>{rows.map((campaign) => {
          const metric = campaign.dailyMetrics[0];
          return <tr key={campaign.id} className="border-t">
            <th scope="row" className="min-w-40 px-4 py-3 font-medium"><Link href={`/ads/campaigns/${campaign.id}`} className="text-primary hover:underline">{campaign.name}</Link></th>
            <td className="px-4 py-3"><StatusBadge status={campaign.effectiveStatus ?? campaign.configuredStatus ?? "UNKNOWN"} /></td>
            <td className="whitespace-nowrap px-4 py-3">{metric?.reportDate.slice(0, 10) ?? "—"}</td>
            <td className="whitespace-nowrap px-4 py-3">{metric?.spend == null ? "—" : [metric.currency ?? account.currency, metric.spend].filter(Boolean).join(" ")}</td>
            <td className="px-4 py-3">{metric?.impressions ?? "—"}</td><td className="px-4 py-3">{metric?.clicks ?? "—"}</td>
          </tr>;
        })}</tbody>
      </table></div>}
    {(page > 1 || hasNext) && <nav aria-label="Campaign pages" className="flex items-center gap-3 text-sm"><Button variant="outline" size="sm" disabled={page === 1 || campaigns.isFetching} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page}</span><Button variant="outline" size="sm" disabled={!hasNext || campaigns.isFetching} onClick={() => setPage(page + 1)}>Next</Button></nav>}
  </div>;
}
