import { AdsRepository } from './ads.repository.js';

describe('AdsRepository.upsertAccountCampaignInsights', () => {
  it('persists normalized Meta metrics while retaining the raw insight snapshot', async () => {
    const campaignUpsert = vi.fn().mockResolvedValue({ id: 'internal-campaign-1' });
    const metricUpsert = vi.fn().mockResolvedValue({});
    const prisma = {
      $transaction: vi.fn(async (callback: (transaction: unknown) => Promise<void>) => callback({
        adCampaign: { upsert: campaignUpsert },
        adCampaignDailyMetric: { upsert: metricUpsert },
      })),
    };
    const repository = new AdsRepository(prisma as never);
    const raw = {
      account_currency: 'SAR', spend: '10.50', impressions: '100', reach: '80', frequency: '1.25',
      clicks: '7', inline_link_clicks: '5', outbound_clicks: [{ action_type: 'outbound_click', value: '3' }],
      actions: [{ action_type: 'purchase', value: '2' }, { action_type: 'lead', value: '1' }],
      action_values: [{ action_type: 'purchase', value: '40.25' }],
      purchase_roas: [{ action_type: 'purchase', value: '3.83' }],
    };

    await repository.upsertAccountCampaignInsights(
      { id: 'account-1', merchantId: 'merchant-1', currency: 'USD' },
      [{ id: 'external-campaign-1', name: 'Campaign', objective: 'OUTCOME_SALES' }],
      [{ campaign_id: 'external-campaign-1', date_start: '2026-11-29', date_stop: '2026-11-29', raw }],
    );

    const data = metricUpsert.mock.calls[0][0].create;
    expect(data).toMatchObject({
      currency: 'SAR', spend: '10.50', impressions: 100n, reach: 80n, frequency: '1.25',
      clicks: 7n, inlineLinkClicks: 5n, outboundClicks: 3n, reportedPurchases: 2n,
      reportedPurchaseValue: '40.25', reportedLeads: 1n, providerReportedPurchaseRoas: '3.83',
      clickDefinition: 'META_ALL_CLICKS', actionCounts: { purchase: '2', lead: '1' },
      actionValues: { purchase: '40.25' }, metricVersion: 'meta-insights-v2', metaRaw: raw,
    });
  });
});
