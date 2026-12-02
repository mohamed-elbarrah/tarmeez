import type {
  AdsAnalyticsResponse,
  AdsAnalyticsTotals,
  AdsGoal,
} from "@tarmeez/types";

export type AdsAnalyticsPlatformView = AdsAnalyticsResponse["platforms"][number] & {
  spendAmount: number | null;
  providerRoas: string | null;
  reportedValueRoas: string | null;
};

export interface AdsAnalyticsView extends Omit<AdsAnalyticsResponse, "platforms"> {
  dailySpend: Array<{ date: string; amount: number | null; platforms: AdsAnalyticsResponse["days"][number]["platforms"] }>;
  platforms: AdsAnalyticsPlatformView[];
  sourceBreakdown: { available: false; records: [] };
  audienceBreakdown: { available: false; records: [] };
}

export function createAdsAnalyticsView(response: AdsAnalyticsResponse): AdsAnalyticsView {
  return {
    ...response,
    dailySpend: response.days.map((day) => ({
      date: day.date,
      amount: parseApiAmount(day.totals.spend.amount),
      platforms: day.platforms ?? [],
    })),
    platforms: response.platforms.map((platform) => ({
      ...platform,
      spendAmount: parseApiAmount(platform.totals.spend.amount),
      providerRoas: platform.totals.providerReportedPurchaseRoas,
      reportedValueRoas: platform.totals.reportedPurchaseValueRoas,
    })),
    sourceBreakdown: { available: false, records: [] },
    audienceBreakdown: { available: false, records: [] },
  };
}

export function goalResultValue(
  goal: AdsGoal,
  totals: AdsAnalyticsTotals,
): string | null {
  switch (goal) {
    case "SALES":
      return totals.reportedPurchases;
    case "LEADS":
      return totals.reportedLeads;
    case "TRAFFIC":
      return totals.clicks;
    case "AWARENESS":
      return totals.impressions;
    case "APP_PROMOTION":
      return totals.reportedAppInstalls;
    case "ENGAGEMENT":
    case "UNKNOWN":
      return null;
  }
}

function parseApiAmount(value: string | null): number | null {
  if (value === null || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
