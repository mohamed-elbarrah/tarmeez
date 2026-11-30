import { AnalyticsService } from './analytics.service.js';

const base = (overrides: Record<string, unknown> = {}) => ({
  platform: 'META' as const,
  accountId: 'meta-account-1',
  accountName: 'Meta shop',
  campaignId: 'campaign-1',
  campaignName: 'Sales campaign',
  goal: 'SALES' as const,
  date: '2026-11-29',
  dataSource: 'LIVE' as const,
  currency: 'SAR',
  spend: '100.00',
  impressions: '1000',
  reach: '800',
  frequency: '1.25',
  clicks: '50',
  clickDefinition: 'META_ALL_CLICKS' as const,
  reportedPurchases: '2',
  reportedPurchaseValue: '400.00',
  reportedLeads: null,
  providerReportedPurchaseRoas: '3.7500',
  retrievedAt: new Date('2026-11-30T01:00:00.000Z'),
  ...overrides,
});

describe('AnalyticsService.getAdsAnalytics', () => {
  it('converts native currency before totals and excludes mock rows from the all-platform headline', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({
        records: [base()],
        accounts: [
          {
            id: 'meta-account-1',
            platform: 'META',
            name: 'Meta shop',
            currency: 'SAR',
            status: 'CONNECTED',
            lastMetricsSyncAt: new Date('2026-11-30T01:00:00Z'),
          },
        ],
      }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    const result = await service.getAdsAnalytics('user-1', {
      from: '2026-11-29',
      to: '2026-11-29',
      platform: 'ALL',
      goal: 'ALL',
    });

    expect(result.currency).toMatchObject({
      code: 'USD',
      source: 'WORKSPACE_SETTING',
      fxRateSource: 'TEST_FIXTURE',
    });
    expect(result.totals.spend).toMatchObject({
      amount: '26.6667',
      currency: 'USD',
      nativeAmount: '100.0000',
      nativeCurrency: 'SAR',
      fxRateSource: 'TEST_FIXTURE',
    });
    expect(result.totals.reportedPurchaseValue.amount).toBe('106.6668');
    expect(result.totals.providerReportedPurchaseRoas).toBe('3.7500');
    expect(result.totals.reportedPurchaseValueRoas).toBe('4.0000');
    expect(
      result.platforms.some((platform) => platform.dataSource === 'MOCK'),
    ).toBe(true);
    expect(result.totals.dataSource).toBe('LIVE');
    expect(result.freshness.partial).toBe(false);
  });

  it('returns null for unsupported FX and marks report partial instead of mixing currencies', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({
        records: [
          base({ currency: 'XYZ', providerReportedPurchaseRoas: null }),
        ],
        accounts: [
          {
            id: 'meta-account-1',
            platform: 'META',
            name: 'Meta shop',
            currency: 'XYZ',
            status: 'CONNECTED',
            lastMetricsSyncAt: null,
          },
        ],
      }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    const result = await service.getAdsAnalytics('user-1', {
      from: '2026-11-29',
      to: '2026-11-29',
      platform: 'META',
      goal: 'ALL',
    });

    expect(result.totals.spend.amount).toBeNull();
    expect(result.freshness).toMatchObject({
      partial: true,
      missingFxCurrencies: ['XYZ'],
    });
  });

  it('filters by goal and suppresses clicks when a report combines different click definitions', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({
        records: [
          base(),
          base({
            campaignId: 'traffic-1',
            campaignName: 'Traffic',
            goal: 'TRAFFIC',
            clickDefinition: 'META_OUTBOUND_CLICKS',
            clicks: '20',
          }),
        ],
        accounts: [
          {
            id: 'meta-account-1',
            platform: 'META',
            name: 'Meta shop',
            currency: 'SAR',
            status: 'CONNECTED',
            lastMetricsSyncAt: null,
          },
        ],
      }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    const allGoals = await service.getAdsAnalytics('user-1', {
      from: '2026-11-29',
      to: '2026-11-29',
      platform: 'META',
      goal: 'ALL',
    });
    const salesOnly = await service.getAdsAnalytics('user-1', {
      from: '2026-11-29',
      to: '2026-11-29',
      platform: 'META',
      goal: 'SALES',
    });

    expect(allGoals.totals.clicks).toBeNull();
    expect(allGoals.totals.clickDefinitions).toEqual([
      'META_ALL_CLICKS',
      'META_OUTBOUND_CLICKS',
    ]);
    expect(salesOnly.totals.clicks).toBe('50');
    expect(salesOnly.campaigns).toHaveLength(1);
  });

  it('supports a seven-day mock-platform account report and equal-length previous period', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({ records: [], accounts: [] }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    const result = await service.getAdsAnalytics('user-1', {
      from: '2026-11-23',
      to: '2026-11-29',
      platform: 'ALL',
      goal: 'ALL',
      accountId: 'mock-google-account',
    });

    expect(result.period).toEqual({ from: '2026-11-23', to: '2026-11-29' });
    expect(result.previousPeriod).toEqual({
      from: '2026-11-16',
      to: '2026-11-22',
    });
    expect(result.days).toHaveLength(7);
    expect(result.totals.dataSource).toBe('MOCK');
    expect(result.goals[0]).toHaveProperty('previousTotals');
    expect(result.accounts).toEqual([
      {
        id: 'mock-google-account',
        platform: 'GOOGLE',
        name: 'Google demo account',
        currency: 'USD',
        dataSource: 'MOCK',
      },
    ]);
  });

  it('converts each native currency before summing and omits a misleading single native amount', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({
        records: [
          base(),
          base({
            campaignId: 'campaign-2',
            accountId: 'meta-account-2',
            accountName: 'Meta EU',
            currency: 'EUR',
            spend: '10.00',
            reportedPurchaseValue: '50.00',
          }),
        ],
        accounts: [
          {
            id: 'meta-account-1',
            platform: 'META',
            name: 'Meta shop',
            currency: 'SAR',
            status: 'CONNECTED',
            lastMetricsSyncAt: new Date('2026-11-30T01:00:00Z'),
          },
          {
            id: 'meta-account-2',
            platform: 'META',
            name: 'Meta EU',
            currency: 'EUR',
            status: 'CONNECTED',
            lastMetricsSyncAt: new Date('2026-11-30T01:00:00Z'),
          },
        ],
      }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    const result = await service.getAdsAnalytics('user-1', {
      from: '2026-11-29',
      to: '2026-11-29',
      platform: 'META',
      goal: 'ALL',
    });

    expect(result.totals.spend).toMatchObject({
      amount: '37.4667',
      currency: 'USD',
      nativeAmount: null,
      nativeCurrency: null,
      fxRate: null,
    });
  });

  it('rejects an account filter that belongs to a different selected platform', async () => {
    const repository = {
      findMembership: vi.fn().mockResolvedValue({
        merchantId: 'merchant-1',
        merchantStatus: 'ACTIVE',
        reportingCurrency: 'USD',
      }),
      loadReport: vi.fn().mockResolvedValue({ records: [], accounts: [] }),
    };
    const service = new AnalyticsService(
      repository as never,
      new (await import('./mock-ads.provider.js')).MockAdsProvider(),
    );

    await expect(
      service.getAdsAnalytics('user-1', {
        from: '2026-11-29',
        to: '2026-11-29',
        platform: 'META',
        goal: 'ALL',
        accountId: 'mock-google-account',
      }),
    ).rejects.toMatchObject({
      response: { key: 'errors.ads.account_not_found' },
    });
  });
});
