import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdsPage } from "@/components/features/ads/AdsPage";
import { ConnectedCampaigns } from "@/components/features/ads/ConnectedCampaigns";


export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdsCampaigns.metadata");
  return { title: t("overview") };
}

export default async function AdsRoutePage({ searchParams }: { searchParams: Promise<{ accountId?: string | string[] }> }) {
  const { accountId } = await searchParams;
  return typeof accountId === "string" && accountId ? <ConnectedCampaigns key={accountId} accountId={accountId} /> : <AdsPage />;
}
