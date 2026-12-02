import type {
  AdsAnalyticsDataSource,
  AdsClickDefinition,
  AdsGoal,
  AdsPlatform,
} from '@tarmeez/types';

export type {
  AdsAnalyticsPeriod,
  AdsAnalyticsResponse,
  AdsAnalyticsTotals,
  ConvertedMoney,
} from '@tarmeez/types';

export type CanonicalAdsGoal = AdsGoal;
export type DataSource = AdsAnalyticsDataSource;
export type { AdsPlatform, AdsClickDefinition };

export interface AdsAnalyticsDailyRecord {
  platform: AdsPlatform;
  accountId: string;
  accountName: string;
  campaignId: string;
  campaignName: string;
  goal: CanonicalAdsGoal;
  date: string;
  dataSource: DataSource;
  currency: string | null;
  spend: string | null;
  impressions: string | null;
  reach: string | null;
  frequency: string | null;
  clicks: string | null;
  clickDefinition: AdsClickDefinition | null;
  reportedPurchases: string | null;
  reportedPurchaseValue: string | null;
  reportedLeads: string | null;
  reportedAppInstalls: string | null;
  providerReportedPurchaseRoas: string | null;
  retrievedAt: Date | null;
}
