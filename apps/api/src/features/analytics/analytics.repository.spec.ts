import { AnalyticsRepository } from './analytics.repository.js';

describe('AnalyticsRepository.loadReport', () => {
  it('uses outbound clicks for traffic campaigns while retaining the all-click definition elsewhere', async () => {
    const reportDate = new Date('2026-11-29T00:00:00.000Z');
    const prisma = {
      adAccountConnection: { findMany: vi.fn().mockResolvedValue([{ id: 'account-1', provider: 'META', name: 'Meta', currency: 'SAR', status: 'CONNECTED', lastMetricsSyncAt: null }]) },
      adCampaign: { findMany: vi.fn().mockResolvedValue([
        { id: 'traffic-1', name: 'Traffic', objective: 'OUTCOME_TRAFFIC', accountConnection: { id: 'account-1', name: 'Meta', provider: 'META', currency: 'SAR' }, dailyMetrics: [{ reportDate, currency: 'SAR', spend: '10', impressions: 100n, reach: 80n, frequency: '1.25', clicks: 20n, outboundClicks: 12n, inlineLinkClicks: 10n, reportedPurchases: null, reportedPurchaseValue: null, reportedLeads: null, providerReportedPurchaseRoas: null, clickDefinition: 'META_ALL_CLICKS', retrievedAt: reportDate }] },
        { id: 'sales-1', name: 'Sales', objective: 'OUTCOME_SALES', accountConnection: { id: 'account-1', name: 'Meta', provider: 'META', currency: 'SAR' }, dailyMetrics: [{ reportDate, currency: 'SAR', spend: '10', impressions: 100n, reach: 80n, frequency: '1.25', clicks: 20n, outboundClicks: 12n, inlineLinkClicks: 10n, reportedPurchases: 1n, reportedPurchaseValue: '20', reportedLeads: null, providerReportedPurchaseRoas: null, clickDefinition: 'META_ALL_CLICKS', retrievedAt: reportDate }] },
      ]) },
    };
    const repository = new AnalyticsRepository(prisma as never);

    const report = await repository.loadReport('merchant-1', '2026-11-29', '2026-11-29');

    expect(report.records.find((row) => row.campaignId === 'traffic-1')).toMatchObject({
      clicks: '12', clickDefinition: 'META_OUTBOUND_CLICKS',
    });
    expect(report.records.find((row) => row.campaignId === 'sales-1')).toMatchObject({
      clicks: '20', clickDefinition: 'META_ALL_CLICKS',
    });
  });
});
