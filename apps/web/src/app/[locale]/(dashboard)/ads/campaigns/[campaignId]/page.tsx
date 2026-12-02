import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CampaignDetailPage } from "@/components/features/ads/CampaignDetailPage";


export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("AdsCampaigns.metadata");
  return { title: t("campaign") };
}

export default async function CampaignRoutePage({
  params,
}: {
  params: Promise<{ campaignId: string }>;
}) {
  const { campaignId } = await params;
  return <CampaignDetailPage campaignId={campaignId} />;
}
