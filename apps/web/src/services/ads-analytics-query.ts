import type { AdsAnalyticsQuery, AdsGoal, AdsPlatform } from "@tarmeez/types";

export interface AdsAnalyticsFilter {
  days: 7 | 30;
  platform: AdsPlatform | "ALL";
  goal: AdsGoal | "ALL";
  accountId: string;
}

export function createAdsAnalyticsQuery(
  filter: AdsAnalyticsFilter,
  now = new Date(),
): AdsAnalyticsQuery {
  const to = now.toISOString().slice(0, 10);
  const fromDate = new Date(`${to}T00:00:00.000Z`);
  fromDate.setUTCDate(fromDate.getUTCDate() - filter.days + 1);
  return {
    from: fromDate.toISOString().slice(0, 10),
    to,
    platform: filter.platform,
    goal: filter.goal,
    ...(filter.accountId !== "ALL" ? { accountId: filter.accountId } : {}),
  };
}

export function buildAdsAnalyticsQueryString(query: AdsAnalyticsQuery): string {
  const params = new URLSearchParams({
    from: query.from,
    to: query.to,
    platform: query.platform,
    goal: query.goal,
  });
  if (query.accountId) params.set("accountId", query.accountId);
  return params.toString();
}
