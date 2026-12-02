export type AdsPlatform = 'META' | 'GOOGLE' | 'TIKTOK' | 'SNAPCHAT';
export type AdsAnalyticsDataSource = 'LIVE' | 'MOCK';
export type AdsGoal =
  | 'SALES'
  | 'LEADS'
  | 'TRAFFIC'
  | 'AWARENESS'
  | 'ENGAGEMENT'
  | 'APP_PROMOTION'
  | 'UNKNOWN';
export type AdsAnalyticsGoalFilter = AdsGoal | 'ALL';
export type AdsPlatformFilter = AdsPlatform | 'ALL';
export type AdsClickDefinition =
  | 'META_ALL_CLICKS'
  | 'META_OUTBOUND_CLICKS'
  | 'META_INLINE_LINK_CLICKS'
  | 'GOOGLE_CLICKS'
  | 'TIKTOK_CLICKS'
  | 'SNAPCHAT_SWIPES';

export interface AdsAnalyticsQuery {
  from: string;
  to: string;
  platform: AdsPlatformFilter;
  goal: AdsAnalyticsGoalFilter;
  accountId?: string;
}

export interface ConvertedMoney {
  amount: string | null;
  currency: string;
  nativeAmount: string | null;
  nativeCurrency: string | null;
  fxRate: string | null;
  fxRateSource: 'TEST_FIXTURE' | null;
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
  dataSource: AdsAnalyticsDataSource | 'MIXED' | 'NONE';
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
  days: Array<{
    date: string;
    totals: AdsAnalyticsTotals;
    platforms?: Array<{
      platform: AdsPlatform;
      dataSource: AdsAnalyticsDataSource;
      totals: AdsAnalyticsTotals;
    }>;
  }>;
  platforms: Array<{
    platform: AdsPlatform;
    dataSource: AdsAnalyticsDataSource;
    totals: AdsAnalyticsTotals;
    accounts: string[];
  }>;
  accounts: Array<{
    id: string;
    platform: AdsPlatform;
    name: string;
    currency: string | null;
    dataSource: AdsAnalyticsDataSource;
  }>;
  campaigns: Array<{
    id: string;
    accountId: string;
    accountName: string;
    platform: AdsPlatform;
    name: string;
    goal: AdsGoal;
    dataSource: AdsAnalyticsDataSource;
    totals: AdsAnalyticsTotals;
    previousTotals: AdsAnalyticsTotals;
  }>;
  goals: Array<{
    goal: AdsGoal;
    dataSource: AdsAnalyticsDataSource;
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
