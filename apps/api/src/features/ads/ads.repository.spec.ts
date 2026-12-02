import { AdsRepository } from './ads.repository.js';

describe('AdsRepository.upsertAccountCampaignInsights', () => {
  it('persists normalized Meta metrics while retaining the raw insight snapshot', async () => {
    const campaignUpsert = vi
      .fn()
      .mockResolvedValue({ id: 'internal-campaign-1' });
    const metricUpsert = vi.fn().mockResolvedValue({});
    const prisma = {
      $transaction: vi.fn(
        async (callback: (transaction: unknown) => Promise<void>) =>
          callback({
            adCampaign: { upsert: campaignUpsert },
            adCampaignDailyMetric: { upsert: metricUpsert },
          }),
      ),
    };
    const repository = new AdsRepository(prisma as never);
    const raw = {
      account_currency: 'SAR',
      spend: '10.50',
      impressions: '100',
      reach: '80',
      frequency: '1.25',
      cpc: '1.50',
      cpm: '105.00',
      ctr: '7.00',
      clicks: '7',
      inline_link_clicks: '5',
      outbound_clicks: [{ action_type: 'outbound_click', value: '3' }],
      actions: [
        { action_type: 'purchase', value: '2' },
        { action_type: 'lead', value: '1' },
      ],
      action_values: [{ action_type: 'purchase', value: '40.25' }],
      cost_per_action_type: [{ action_type: 'purchase', value: 5.25 }],
      purchase_roas: [{ action_type: 'purchase', value: '3.83' }],
    };

    await repository.upsertAccountCampaignInsights(
      { id: 'account-1', merchantId: 'merchant-1', currency: 'USD' },
      [
        {
          id: 'external-campaign-1',
          name: 'Campaign',
          objective: 'OUTCOME_SALES',
        },
      ],
      [
        {
          campaign_id: 'external-campaign-1',
          date_start: '2026-11-29',
          date_stop: '2026-11-29',
          raw,
        },
      ],
    );

    const data = metricUpsert.mock.calls[0][0].create;
    expect(data).toMatchObject({
      currency: 'SAR',
      spend: '10.50',
      impressions: 100n,
      reach: 80n,
      frequency: '1.25',
      cpc: '1.50',
      cpm: '105.00',
      ctr: '7.00',
      clicks: 7n,
      inlineLinkClicks: 5n,
      outboundClicks: 3n,
      reportedPurchases: 2n,
      reportedPurchaseValue: '40.25',
      reportedLeads: 1n,
      providerReportedPurchaseRoas: '3.83',
      clickDefinition: 'META_ALL_CLICKS',
      actionCounts: { purchase: '2', lead: '1' },
      actionValues: { purchase: '40.25' },
      metricVersion: 'meta-insights-v2',
      metaRaw: raw,
    });
    expect(data.actionCosts).toEqual({ purchase: '5.25' });
  });
});

describe('AdsRepository.generateMetaTestAccount', () => {
  it('seeds randomized campaign-level Meta insights for each of the last 30 local dates', async () => {
    const campaignUpsert = vi.fn().mockImplementation(
      ({
        where,
      }: {
        where: {
          accountConnectionId_externalCampaignId: {
            externalCampaignId: string;
          };
        };
      }) =>
        Promise.resolve({
          id: where.accountConnectionId_externalCampaignId.externalCampaignId,
        }),
    );
    const metricUpsert = vi.fn().mockResolvedValue({});
    const account = {
      id: 'test-account',
      name: 'Meta test account · Morocco',
      ownerUserId: 'owner-1',
      provider: 'META',
      externalAccountId: 'test-meta-merchant-1',
      currency: 'MAD',
      reportingTimeZone: 'Africa/Casablanca',
      status: 'CONNECTED',
      lastCampaignSyncAt: new Date(),
      lastMetricsSyncAt: new Date(),
    };
    const transaction = {
      adAccountConnection: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue(account),
      },
      adAuthorization: {
        create: vi.fn().mockResolvedValue({ id: 'authorization-1' }),
      },
      adCampaign: { upsert: campaignUpsert },
      adCampaignDailyMetric: { findMany: vi.fn().mockResolvedValue([]), deleteMany: vi.fn(), upsert: metricUpsert },
    };
    const prisma = {
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) =>
        callback(transaction),
      ),
    };
    const repository = new AdsRepository(prisma as never);

    const result = await repository.generateMetaTestAccount({
      merchantId: 'merchant-1',
      ownerUserId: 'owner-1',
    }, { random: () => 0.5, now: new Date('2026-11-30T12:00:00Z') });

    expect(result).toMatchObject({ id: 'test-account' });
    expect(transaction.adAccountConnection.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          provider_externalAccountId: {
            provider: 'META',
            externalAccountId: 'test-meta-merchant-1',
          },
        },
        create: expect.objectContaining({
          currency: 'MAD',
          isTestAccount: true,
        }),
      }),
    );
    expect(campaignUpsert).toHaveBeenCalledTimes(6);
    expect(metricUpsert).toHaveBeenCalledTimes(180);
    const dates = new Set(metricUpsert.mock.calls.map(([input]) => input.create.reportDate.toISOString().slice(0, 10)));
    expect(dates.size).toBe(30);
    const stored = metricUpsert.mock.calls.find(
      ([input]) => input.create.metaRaw.objective === 'OUTCOME_APP_PROMOTION',
    )?.[0].create;
    expect(stored.currency).toBe('MAD');
    expect(stored.reportedAppInstalls).toBeGreaterThan(0n);
    expect(stored.metaRaw.account_id).toBe(account.externalAccountId);
    expect(stored.metaRaw).not.toHaveProperty('ad_id');
  });

  it('does not regenerate existing test-account history', async () => {
    const account = {
      id: 'test-account', name: 'Meta test account · Morocco', ownerUserId: 'owner-1', provider: 'META',
      externalAccountId: 'test-meta-merchant-1', currency: 'MAD', reportingTimeZone: 'Africa/Casablanca',
      status: 'CONNECTED', lastCampaignSyncAt: new Date(), lastMetricsSyncAt: new Date(),
    };
    const metricUpsert = vi.fn();
    const transaction = {
      adAccountConnection: {
        findUnique: vi.fn().mockResolvedValue({ authorizationId: 'authorization-1' }),
        upsert: vi.fn().mockResolvedValue(account),
      },
      adAuthorization: { create: vi.fn() },
      adCampaign: { upsert: vi.fn().mockResolvedValue({ id: 'campaign-1' }) },
      adCampaignDailyMetric: {
        findMany: vi.fn().mockResolvedValue([{ metaRaw: { account_id: 'test-meta-merchant-1' } }]),
        deleteMany: vi.fn(),
        upsert: metricUpsert,
      },
    };
    const repository = new AdsRepository({
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction)),
    } as never);

    await repository.generateMetaTestAccount(
      { merchantId: 'merchant-1', ownerUserId: 'owner-1' },
      { random: () => 0.5, now: new Date('2026-11-30T12:00:00Z') },
    );

    expect(transaction.adCampaignDailyMetric.findMany).toHaveBeenCalled();
    expect(metricUpsert).not.toHaveBeenCalled();
    expect(transaction.adCampaignDailyMetric.deleteMany).not.toHaveBeenCalled();
    expect(transaction.adAuthorization.create).not.toHaveBeenCalled();
  });

  it('replaces legacy fixed-account-ID metrics once with randomized account-consistent history', async () => {
    const account = {
      id: 'test-account', name: 'Meta test account · Morocco', ownerUserId: 'owner-1', provider: 'META',
      externalAccountId: 'test-meta-merchant-1', currency: 'MAD', reportingTimeZone: 'Africa/Casablanca',
      status: 'CONNECTED', lastCampaignSyncAt: new Date(), lastMetricsSyncAt: new Date(),
    };
    const metricUpsert = vi.fn().mockResolvedValue({});
    const metricDeleteMany = vi.fn().mockResolvedValue({ count: 178 });
    const transaction = {
      adAccountConnection: {
        findUnique: vi.fn().mockResolvedValue({ authorizationId: 'authorization-1' }),
        upsert: vi.fn().mockResolvedValue(account),
      },
      adAuthorization: { create: vi.fn() },
      adCampaign: {
        upsert: vi.fn().mockImplementation(({ where }: { where: { accountConnectionId_externalCampaignId: { externalCampaignId: string } } }) => Promise.resolve({ id: where.accountConnectionId_externalCampaignId.externalCampaignId })),
      },
      adCampaignDailyMetric: {
        findMany: vi.fn().mockResolvedValue([
          { metaRaw: { account_id: 'test-meta-merchant-1' } },
          { metaRaw: { account_id: '2284881682425408' } },
        ]),
        deleteMany: metricDeleteMany,
        upsert: metricUpsert,
      },
    };
    const repository = new AdsRepository({
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction)),
    } as never);

    await repository.generateMetaTestAccount(
      { merchantId: 'merchant-1', ownerUserId: 'owner-1' },
      { random: () => 0.5, now: new Date('2026-11-30T12:00:00Z') },
    );

    expect(metricDeleteMany).toHaveBeenCalledWith({
      where: { campaign: { accountConnectionId: 'test-account' } },
    });
    expect(metricUpsert).toHaveBeenCalledTimes(180);
    expect(metricUpsert.mock.calls.every(([input]) => input.create.metaRaw.account_id === account.externalAccountId)).toBe(true);
  });
});

describe('AdsRepository.syncMetaTestAccountDay', () => {
  it('reconciles a sparse campaign snapshot for only the requested date', async () => {
    const campaigns = [
      '120210000001', '120210000002', '120210000003',
      '120210000004', '120210000005', '120210000006',
    ].map((externalCampaignId) => ({ id: `internal-${externalCampaignId}`, externalCampaignId }));
    const campaignFindMany = vi.fn().mockResolvedValue(campaigns);
    const metricDeleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const metricUpsert = vi.fn().mockResolvedValue({});
    const transaction = {
      adCampaign: { findMany: campaignFindMany },
      adCampaignDailyMetric: { deleteMany: metricDeleteMany, upsert: metricUpsert },
    };
    const repository = new AdsRepository({
      $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction)),
    } as never);
    let randomCalls = 0;

    const result = await repository.syncMetaTestAccountDay(
      { id: 'test-account', externalAccountId: 'test-meta-merchant-1', currency: 'MAD' },
      '2026-11-30',
      () => (randomCalls++ === 0 ? 0.99 : 0.5),
    );

    expect(result).toEqual({ campaigns: 5, metrics: 5 });
    expect(campaignFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { accountConnectionId: 'test-account' },
    }));
    expect(metricDeleteMany).toHaveBeenCalledWith({
      where: {
        campaignId: { in: ['internal-120210000001'] },
        reportDate: new Date('2026-11-30T00:00:00.000Z'),
      },
    });
    expect(metricUpsert).toHaveBeenCalledTimes(5);
    expect(metricUpsert.mock.calls.every(([input]) => input.create.reportDate.toISOString() === '2026-11-30T00:00:00.000Z')).toBe(true);
    expect(metricUpsert.mock.calls.every(([input]) => input.create.metaRaw.account_id === 'test-meta-merchant-1')).toBe(true);
  });
});

describe('AdsRepository.listConnectedAccountsForSync', () => {
  it('includes connected test accounts in scheduled sync discovery', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new AdsRepository({ adAccountConnection: { findMany } } as never);

    await repository.listConnectedAccountsForSync();

    const query = findMany.mock.calls[0][0];
    expect(query.where.status).toBe('CONNECTED');
    expect(query.where.isTestAccount).not.toBe(false);
  });
});
