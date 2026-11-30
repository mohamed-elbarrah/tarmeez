import type {
  AdsAnalyticsDailyRecord,
  AdsClickDefinition,
  AdsPlatform,
} from './ads-analytics.types.js';

const mockAccounts: Array<{
  platform: Exclude<AdsPlatform, 'META'>;
  id: string;
  name: string;
  currency: string;
}> = [
  {
    platform: 'GOOGLE',
    id: 'mock-google-account',
    name: 'Google demo account',
    currency: 'USD',
  },
  {
    platform: 'TIKTOK',
    id: 'mock-tiktok-account',
    name: 'TikTok demo account',
    currency: 'AED',
  },
  {
    platform: 'SNAPCHAT',
    id: 'mock-snapchat-account',
    name: 'Snapchat demo account',
    currency: 'SAR',
  },
];

const campaigns = [
  { suffix: 'sales', name: 'Demo sales campaign', goal: 'SALES' as const },
  {
    suffix: 'traffic',
    name: 'Demo traffic campaign',
    goal: 'TRAFFIC' as const,
  },
  { suffix: 'leads', name: 'Demo lead campaign', goal: 'LEADS' as const },
  {
    suffix: 'awareness',
    name: 'Demo awareness campaign',
    goal: 'AWARENESS' as const,
  },
];

export class MockAdsProvider {
  getAccounts() {
    return mockAccounts.map((account) => ({
      ...account,
      dataSource: 'MOCK' as const,
    }));
  }

  getRecords(from: string, to: string): AdsAnalyticsDailyRecord[] {
    const rows: AdsAnalyticsDailyRecord[] = [];
    for (const date of datesBetween(from, to)) {
      for (const account of mockAccounts) {
        for (const campaign of campaigns) {
          const seed = hash(`${account.id}:${campaign.suffix}:${date}`);
          const spend = 20 + (seed % 1800) / 100;
          const impressions = 1000 + (seed % 80_000);
          const clicks = 12 + (seed % 1400);
          const purchaseCount =
            campaign.goal === 'SALES' ? String(seed % 9) : null;
          rows.push({
            platform: account.platform,
            accountId: account.id,
            accountName: account.name,
            campaignId: `${account.id}-${campaign.suffix}`,
            campaignName: campaign.name,
            goal: campaign.goal,
            date,
            dataSource: 'MOCK',
            currency: account.currency,
            spend: spend.toFixed(2),
            impressions: String(impressions),
            reach: String(Math.floor(impressions * 0.72)),
            frequency: '1.39',
            clicks: String(clicks),
            clickDefinition: clickDefinition(account.platform),
            reportedPurchases: purchaseCount,
            reportedPurchaseValue:
              purchaseCount === null
                ? null
                : (Number(purchaseCount) * (80 + (seed % 220))).toFixed(2),
            reportedLeads: campaign.goal === 'LEADS' ? String(seed % 11) : null,
            reportedAppInstalls: null,
            providerReportedPurchaseRoas:
              purchaseCount && spend > 0
                ? (
                    (Number(purchaseCount) * (80 + (seed % 220))) /
                    spend
                  ).toFixed(4)
                : null,
            retrievedAt: null,
          });
        }
      }
    }
    return rows;
  }
}

function datesBetween(from: string, to: string): string[] {
  const start = Date.parse(`${from}T00:00:00.000Z`);
  const end = Date.parse(`${to}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end)
    return [];
  const result: string[] = [];
  for (let day = start; day <= end; day += 86_400_000)
    result.push(new Date(day).toISOString().slice(0, 10));
  return result;
}

function hash(value: string): number {
  let result = 2166136261;
  for (const character of value)
    result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

function clickDefinition(
  platform: Exclude<AdsPlatform, 'META'>,
): AdsClickDefinition {
  if (platform === 'GOOGLE') return 'GOOGLE_CLICKS';
  if (platform === 'TIKTOK') return 'TIKTOK_CLICKS';
  return 'SNAPCHAT_SWIPES';
}
