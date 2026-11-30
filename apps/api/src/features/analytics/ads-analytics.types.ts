import type { CanonicalAdsGoal } from './ads-goal.js';
import type { FxRate } from './ads-fx-rates.js';

export type AdsPlatform = 'META' | 'GOOGLE' | 'TIKTOK' | 'SNAPCHAT';
export type DataSource = 'LIVE' | 'MOCK';
export type AdsClickDefinition =
  | 'META_ALL_CLICKS'
  | 'META_OUTBOUND_CLICKS'
  | 'META_INLINE_LINK_CLICKS'
  | 'GOOGLE_CLICKS'
  | 'TIKTOK_CLICKS'
  | 'SNAPCHAT_SWIPES';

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

export interface ConvertedMoney {
  amount: string | null;
  currency: string;
  nativeAmount: string | null;
  nativeCurrency: string | null;
  fxRate: string | null;
  fxRateSource: FxRate['source'] | null;
  fxRateDate: string | null;
}

export interface AdsAnalyticsTotals {
  spend: ConvertedMoney;
  impressions: string | null;
  reach: string | null;
  frequency: string | null;
  clicks: string | null;
  clickDefinitions: AdsClickDefinition[];
  ctr: string | null;
  reportedPurchases: string | null;
  reportedPurchaseValue: ConvertedMoney;
  reportedPurchaseValueRoas: string | null;
  reportedLeads: string | null;
  reportedAppInstalls: string | null;
  providerReportedPurchaseRoas: string | null;
  campaignCount: number;
  dataSource: DataSource | 'MIXED' | 'NONE';
}

export interface AdsAnalyticsPeriod {
  from: string;
  to: string;
}

export interface AdsAnalyticsResponse {
  period: AdsAnalyticsPeriod;
  previousPeriod: AdsAnalyticsPeriod;
  currency: {
    code: string;
    source: 'WORKSPACE_SETTING';
    fxRateSource: 'TEST_FIXTURE';
  };
  totals: AdsAnalyticsTotals;
  previousTotals: AdsAnalyticsTotals;
  days: Array<{ date: string; totals: AdsAnalyticsTotals }>;
  platforms: Array<{
    platform: AdsPlatform;
    dataSource: DataSource;
    totals: AdsAnalyticsTotals;
    accounts: string[];
  }>;
  accounts: Array<{
    id: string;
    platform: AdsPlatform;
    name: string;
    currency: string | null;
    dataSource: DataSource;
  }>;
  campaigns: Array<{
    id: string;
    accountId: string;
    accountName: string;
    platform: AdsPlatform;
    name: string;
    goal: CanonicalAdsGoal;
    dataSource: DataSource;
    totals: AdsAnalyticsTotals;
    previousTotals: AdsAnalyticsTotals;
  }>;
  goals: Array<{
    goal: CanonicalAdsGoal;
    dataSource: DataSource;
    totals: AdsAnalyticsTotals;
    previousTotals: AdsAnalyticsTotals;
  }>;
  freshness: {
    dataThrough: string | null;
    latestSyncAt: string | null;
    partial: boolean;
    missingFxCurrencies: string[];
  };
  coverage: {
    live: AdsPlatform[];
    mock: AdsPlatform[];
    unavailable: AdsPlatform[];
  };
}
