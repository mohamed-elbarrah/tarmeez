import { normalizeMetaInsight } from './meta-metric-normalizer.js';

describe('normalizeMetaInsight', () => {
  it('extracts comparable Meta daily values by action type while preserving raw data', () => {
    const raw = {
      account_currency: 'SAR',
      reach: '90',
      frequency: '1.75',
      inline_link_clicks: '8',
      outbound_clicks: [{ action_type: 'outbound_click', value: '5' }],
      actions: [
        { action_type: 'purchase', value: '2' },
        { action_type: 'offsite_conversion.fb_pixel_lead', value: '3' },
      ],
      action_values: [{ action_type: 'purchase', value: '150.50' }],
      purchase_roas: [{ action_type: 'purchase', value: '2.25' }],
    };

    expect(
      normalizeMetaInsight(raw, 'campaign-1', '2026-11-29', 'USD'),
    ).toMatchObject({
      campaignId: 'campaign-1',
      reportDate: '2026-11-29',
      currency: 'SAR',
      reach: '90',
      frequency: '1.75',
      clicks: null,
      inlineLinkClicks: '8',
      outboundClicks: '5',
      reportedPurchases: '2',
      reportedPurchaseValue: '150.50',
      reportedLeads: '3',
      providerReportedPurchaseRoas: '2.25',
      clickDefinition: 'META_ALL_CLICKS',
      raw,
    });
  });

  it('preserves zero as a reported value and returns null for absent or malformed metrics', () => {
    const normalized = normalizeMetaInsight(
      {
        impressions: '0',
        clicks: 'not-a-count',
        actions: [{ action_type: 'purchase', value: '0' }],
      },
      'campaign-2',
      '2026-11-29',
      null,
    );

    expect(normalized).toMatchObject({
      impressions: '0',
      clicks: null,
      reportedPurchases: '0',
      reportedPurchaseValue: null,
      reach: null,
      currency: null,
    });
    expect(
      normalizeMetaInsight(
        { account_currency: ' ' },
        'campaign-3',
        '2026-11-29',
        'EUR',
      ).currency,
    ).toBe('EUR');
  });

  it('normalizes numeric cost values and selects app installs and inline traffic clicks', () => {
    const normalized = normalizeMetaInsight(
      {
        clicks: '673',
        inline_link_clicks: '471',
        cpc: '0.777058',
        cpm: '29.449396',
        ctr: '3.792263',
        actions: [{ action_type: 'mobile_app_install', value: '43' }],
        cost_per_action_type: [
          { action_type: 'mobile_app_install', value: 5.374419 },
        ],
      },
      'campaign-4',
      '2026-11-29',
      'MAD',
    );
    expect(normalized).toMatchObject({
      inlineLinkClicks: '471',
      reportedAppInstalls: '43',
      cpc: '0.777058',
      cpm: '29.449396',
      ctr: '3.792263',
      actionCosts: { mobile_app_install: '5.374419' },
    });
  });
});
