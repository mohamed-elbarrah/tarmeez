import { AdsPage } from "@/components/features/ads/AdsPage";
import { ConnectedCampaigns } from "@/components/features/ads/ConnectedCampaigns";

export const metadata = { title: "Marketing overview — Tarmeez" };

export default async function AdsRoutePage({ searchParams }: { searchParams: Promise<{ accountId?: string | string[] }> }) {
  const { accountId } = await searchParams;
  return typeof accountId === "string" && accountId ? <ConnectedCampaigns key={accountId} accountId={accountId} /> : <AdsPage />;
}
