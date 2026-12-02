import { generateTestCampaignInsights, metaTestCampaigns } from './meta-test-account.simulator.js';

describe('Meta test account simulator', () => {
  it('generates campaign-level Meta insight rows for each configured objective', () => {
    const insights = generateTestCampaignInsights('2026-11-30', 'test-meta-merchant-1', () => 0.5);

    expect(metaTestCampaigns).toHaveLength(6);
    expect(insights).toHaveLength(6);
    expect(new Set(insights.map((insight) => insight.campaign_id)).size).toBe(6);
    for (const insight of insights) {
      expect(insight.date_start).toBe('2026-11-30');
      expect(insight.date_stop).toBe('2026-11-30');
      expect(insight.raw).toMatchObject({
        account_id: 'test-meta-merchant-1',
        account_currency: 'MAD',
        campaign_id: insight.campaign_id,
        date_start: '2026-11-30',
        date_stop: '2026-11-30',
      });
      expect(Object.keys(insight.raw)).not.toEqual(expect.arrayContaining(['ad_id', 'adset_id', 'ad_name', 'adset_name']));
      for (const field of ['spend', 'impressions', 'reach', 'frequency', 'clicks', 'inline_link_clicks', 'cpc', 'cpm', 'ctr']) {
        expect(typeof insight.raw[field]).toBe('string');
      }
      expect(Array.isArray(insight.raw.actions)).toBe(true);
      expect(Array.isArray(insight.raw.cost_per_action_type)).toBe(true);
    }
  });

  it('adds objective-specific Meta actions without double-counting purchase variants', () => {
    const insights = generateTestCampaignInsights('2026-11-30', 'test-meta-merchant-1', () => 0.5);
    const byObjective = new Map(insights.map((insight) => [insight.raw.objective, insight.raw]));
    const actionTypes = (raw: Record<string, unknown>) => (raw.actions as Array<{ action_type: string }>).map(({ action_type }) => action_type);
    const costTypes = (raw: Record<string, unknown>) => (raw.cost_per_action_type as Array<{ action_type: string }>).map(({ action_type }) => action_type);

    const sales = byObjective.get('OUTCOME_SALES')!;
    expect(actionTypes(sales)).toEqual(expect.arrayContaining(['add_to_cart', 'purchase', 'omni_purchase']));
    expect(sales.action_values).toEqual(expect.arrayContaining([
      expect.objectContaining({ action_type: 'purchase' }),
      expect.objectContaining({ action_type: 'omni_purchase' }),
    ]));
    expect(sales.purchase_roas).toEqual([expect.objectContaining({ action_type: 'omni_purchase' })]);
    expect(costTypes(sales)).toEqual(expect.arrayContaining(['purchase', 'link_click']));

    const leads = byObjective.get('OUTCOME_LEADS')!;
    expect(actionTypes(leads)).toContain('lead');
    expect(costTypes(leads)).toContain('lead');

    const app = byObjective.get('OUTCOME_APP_PROMOTION')!;
    expect(actionTypes(app)).toContain('mobile_app_install');
    expect(costTypes(app)).toContain('mobile_app_install');

    for (const objective of ['OUTCOME_TRAFFIC', 'OUTCOME_ENGAGEMENT', 'OUTCOME_AWARENESS']) {
      expect(actionTypes(byObjective.get(objective)!)).not.toEqual(expect.arrayContaining(['purchase', 'lead', 'mobile_app_install']));
    }
  });

  it('omits inactive campaign days instead of creating zero metric rows', () => {
    let call = 0;
    const insights = generateTestCampaignInsights('2026-11-30', 'test-meta-merchant-1', () => {
      call += 1;
      return call === 1 ? 0.99 : 0.5;
    });

    expect(insights.map(({ campaign_id }) => campaign_id)).not.toContain(metaTestCampaigns[0].id);
    expect(insights).toHaveLength(5);
  });
});
