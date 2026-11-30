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
  it('seeds a deterministic campaign-level Meta test account with a rolling month of metrics', async () => {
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
      adCampaignDailyMetric: { upsert: metricUpsert },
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
    });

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
    const stored = metricUpsert.mock.calls.find(
      ([input]) => input.create.metaRaw.objective === 'OUTCOME_APP_PROMOTION',
    )?.[0].create;
    expect(stored.currency).toBe('MAD');
    expect(stored.reportedAppInstalls).toBeGreaterThan(0n);
  });
});
